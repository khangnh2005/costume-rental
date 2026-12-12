const RentalOrder = require('../../models/client/order.model');
const RentalCart = require('../../models/client/cart.model');
const Costume = require('../../models/admin/costume.model');
const { getSizeMap } = require('../../helpers/sizeHelper');
const {
  restoreOrderStock,
  deductOrderStockAtomic,
} = require('../../helpers/stockHelper');
const {
  createRentalSlipForOrder,
  attachSlipsToOrders,
} = require('../../helpers/slipHelper');
const {
  getQrExpiryDate,
  buildPaymentQrInfo,
  markOrderPaymentPaid,
  extractOrderCodeFromText,
} = require('../../helpers/paymentHelper');
const {
  syncSepayTransactions,
  isSepayApiConfigured,
} = require('../../helpers/sepayService');

// [POST] /client/orders
module.exports.createOrder = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      customerSnapshot,
      rentalPeriod,
      items,
      paymentMethod = 'CASH',
      notes = '',
      fromCart = false,
    } = req.body;

    // 1. Kiểm tra thông tin người thuê
    const fullName = customerSnapshot?.fullName?.trim() || req.user.fullName;
    const phone = customerSnapshot?.phone?.trim() || req.user.phone;
    const shippingAddress = customerSnapshot?.shippingAddress?.trim() || req.user.address || '';

    if (!fullName) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp họ và tên người thuê đồ!',
      });
    }

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp số điện thoại liên hệ để nhận đồ!',
      });
    }

    // 2. Kiểm tra thời gian thuê
    if (!rentalPeriod || !rentalPeriod.startDate || !rentalPeriod.endDate) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn ngày bắt đầu thuê và ngày trả đồ!',
      });
    }

    const startDate = new Date(rentalPeriod.startDate);
    const endDate = new Date(rentalPeriod.endDate);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Thời gian thuê không hợp lệ!',
      });
    }

    if (endDate < startDate) {
      return res.status(400).json({
        success: false,
        message: 'Ngày trả đồ không thể trước ngày nhận đồ!',
      });
    }

    // Tính số ngày thuê
    const diffTime = Math.max(0, endDate.getTime() - startDate.getTime());
    const rentalDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24))) || 1;

    // 3. Kiểm tra danh sách trang phục
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Danh sách trang phục thuê không được để trống!',
      });
    }

    const sizeMap = await getSizeMap();

    // Tải toàn bộ trang phục liên quan và kiểm tra tồn kho trước khi trừ kho
    const uniqueCostumeIds = [...new Set(items.map((i) => i.costumeId?.toString()).filter(Boolean))];
    const costumes = await Costume.find({
      _id: { $in: uniqueCostumeIds },
      deleted: false,
    }).lean();

    const costumeDocMap = {};
    costumes.forEach((c) => {
      costumeDocMap[c._id.toString()] = c;
    });

    // Bước 3a: Trừ tồn kho nguyên tử (atomic) trong MongoDB để tránh xung đột khi nhiều người đặt cùng lúc
    const deduction = await deductOrderStockAtomic(items, costumeDocMap, sizeMap);
    if (!deduction.ok) {
      return res.status(deduction.status || 400).json({
        success: false,
        message: deduction.message,
      });
    }

    const processedItems = [];
    let totalRental = 0;
    let totalDeposit = 0;

    for (const d of deduction.deductedItems) {
      const { costume, resolved, quantity } = d;
      const dailyPrice = costume.dailyRentalPrice || 0;
      const depositPrice = costume.depositPrice || dailyPrice * 2;
      const subtotalRental = dailyPrice * rentalDays * quantity;
      const subtotalDeposit = depositPrice * quantity;

      totalRental += subtotalRental;
      totalDeposit += subtotalDeposit;

      processedItems.push({
        costumeId: costume._id,
        title: costume.title,
        size: resolved.sizeTitle,
        sizeId: resolved.sizeId,
        quantity,
        image: costume.images && costume.images.length > 0 ? costume.images[0] : '',
        dailyPrice,
        depositPrice,
        subtotalRental,
        subtotalDeposit,
      });
    }

    // Bước 3b: Lưu đơn hàng (tự động hoàn kho nếu lưu đơn thất bại)
    try {
      const totalPayment = totalRental + totalDeposit;

      // Sinh mã đơn hàng duy nhất
      const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const orderCode = `THUE-${todayStr}-${randomSuffix}`;

      const isBanking = paymentMethod === 'BANKING';
      const payments = [
        {
          type: 'DEPOSIT_AND_RENTAL',
          amount: totalPayment,
          method: paymentMethod,
          status: 'PENDING',
          transactionCode: '',
          expiresAt: isBanking ? getQrExpiryDate() : null,
          paidAt: new Date(),
        },
      ];

      const newOrder = new RentalOrder({
        orderCode,
        userId,
        customerSnapshot: {
          fullName,
          phone,
          shippingAddress,
        },
        rentalPeriod: {
          startDate,
          endDate,
          actualReturnDate: null,
          rentalDays,
        },
        items: processedItems,
        pricing: {
          totalRental,
          totalDeposit,
          penaltyFee: 0,
          refundDeposit: 0,
          totalPayment,
        },
        payments,
        orderStatus: 'PENDING',
        notes: (notes || '').trim(),
      });

      await newOrder.save();

      // Lập phiếu thuê trả về cho người dùng & admin + tạo thông báo
      const rentalSlip = await createRentalSlipForOrder(newOrder, paymentMethod, {
        notifyUser: true,
      });

      // Nếu đặt từ giỏ thuê, xóa các sản phẩm đã đặt khỏi giỏ thuê trong DB
      if (fromCart) {
        const cart = await RentalCart.findOne({ userId });
        if (cart && cart.items.length > 0) {
          const orderedSet = new Set(
            processedItems.map(
              (pi) => `${pi.costumeId.toString()}::${(pi.size || '').toLowerCase()}`
            )
          );
          cart.items = cart.items.filter(
            (ci) =>
              !orderedSet.has(
                `${ci.costumeId.toString()}::${(ci.size || '').toLowerCase()}`
              )
          );
          await cart.save();
        }
      }

      const orderObj = newOrder.toObject();
      orderObj.rentalSlip = rentalSlip;
      orderObj.returnSlip = null;
      orderObj.paymentQr = buildPaymentQrInfo(orderObj);

      return res.status(201).json({
        success: true,
        message: 'Đặt thuê trang phục thành công! Phiếu thuê đã được lập.',
        data: orderObj,
        rentalSlip,
      });
    } catch (saveError) {
      // Rollback tồn kho nguyên tử nếu lưu đơn thất bại
      await restoreOrderStock(deduction.deductedItems).catch(() => {});
      throw saveError;
    }
  } catch (error) {
    console.error('Lỗi tạo đơn đặt thuê:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi đặt thuê trang phục: ' + error.message,
    });
  }
};

// [GET] /client/orders/my-orders
module.exports.getMyOrders = async (req, res) => {
  try {
    const userId = req.user._id;
    const { status } = req.query;

    const query = {
      userId,
      deleted: false,
    };

    if (status && status !== 'ALL') {
      query.orderStatus = status;
    }

    const orders = await RentalOrder.find(query).sort({ createdAt: -1 }).lean();
    const enrichedOrders = (await attachSlipsToOrders(orders)).map((o) => ({
      ...o,
      paymentQr: buildPaymentQrInfo(o),
    }));

    res.status(200).json({
      success: true,
      data: enrichedOrders,
    });
  } catch (error) {
    console.error('Lỗi lấy danh sách đơn thuê của tôi:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra trên hệ thống: ' + error.message,
    });
  }
};

// [GET] /client/orders/detail/:id
module.exports.getOrderDetail = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    let query = {
      userId,
      deleted: false,
    };

    if (id.startsWith('THUE-')) {
      query.orderCode = id;
    } else {
      query._id = id;
    }

    const order = await RentalOrder.findOne(query).lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy thông tin đơn thuê trang phục này!',
      });
    }

    const enrichedOrder = await attachSlipsToOrders(order);
    enrichedOrder.paymentQr = buildPaymentQrInfo(enrichedOrder);

    res.status(200).json({
      success: true,
      data: enrichedOrder,
    });
  } catch (error) {
    console.error('Lỗi lấy chi tiết đơn thuê:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra trên hệ thống: ' + error.message,
    });
  }
};

// [PUT] /client/orders/cancel/:id
module.exports.cancelOrder = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    // Chuyển trạng thái nguyên tử từ PENDING -> CANCELLED để tránh hoàn kho 2 lần nếu bấm hủy đồng thời
    const cancelledOrder = await RentalOrder.findOneAndUpdate(
      {
        _id: id,
        userId,
        deleted: false,
        orderStatus: 'PENDING',
      },
      {
        $set: { orderStatus: 'CANCELLED' },
      },
      { new: true }
    );

    if (!cancelledOrder) {
      const existingOrder = await RentalOrder.findOne({
        _id: id,
        userId,
        deleted: false,
      }).lean();

      if (!existingOrder) {
        return res.status(404).json({
          success: false,
          message: 'Không tìm thấy đơn thuê trang phục cần hủy!',
        });
      }

      return res.status(400).json({
        success: false,
        message: 'Chỉ có thể hủy đơn thuê khi đơn đang ở trạng thái "Chờ xác nhận"!',
      });
    }

    // Hoàn trả số lượng trang phục vào kho và mở lại trạng thái active nếu trước đó hết hàng
    await restoreOrderStock(cancelledOrder.items);

    res.status(200).json({
      success: true,
      message: 'Đã hủy đơn thuê trang phục thành công!',
      data: cancelledOrder,
    });
  } catch (error) {
    console.error('Lỗi khi hủy đơn thuê:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi hủy đơn thuê: ' + error.message,
    });
  }
};

function buildOrderLookupQuery(id, userId = null) {
  const query = { deleted: false };
  if (userId) {
    query.userId = userId;
  }
  if (String(id).startsWith('THUE-')) {
    query.orderCode = String(id).trim();
  } else {
    query._id = id;
  }
  return query;
}

// [GET] /client/orders/:id/payment-status
module.exports.getPaymentStatus = async (req, res) => {
  try {
    const lookupQuery = buildOrderLookupQuery(req.params.id, req.user._id);
    let order = await RentalOrder.findOne(lookupQuery).lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy đơn thuê trang phục!',
      });
    }

    let primaryPayment = Array.isArray(order.payments) ? order.payments[0] : null;
    const autoSyncEnabled = isSepayApiConfigured();
    let syncResult = null;

    // Chủ động đồng bộ giao dịch mới nhất từ SePay nếu đơn đang chờ thanh toán chuyển khoản
    if (
      primaryPayment?.method === 'BANKING' &&
      primaryPayment?.status === 'PENDING' &&
      order.orderStatus !== 'CANCELLED' &&
      autoSyncEnabled
    ) {
      syncResult = await syncSepayTransactions({
        force: req.query.sync === '1',
      });
      if (syncResult?.processed?.length > 0) {
        const refreshed = await RentalOrder.findOne(lookupQuery).lean();
        if (refreshed) {
          order = refreshed;
          primaryPayment = Array.isArray(order.payments)
            ? order.payments[0]
            : null;
        }
      }
    }

    const paymentQr = buildPaymentQrInfo(order);

    res.status(200).json({
      success: true,
      data: {
        orderId: order._id,
        orderCode: order.orderCode,
        orderStatus: order.orderStatus,
        paymentStatus: primaryPayment?.status || 'PENDING',
        paymentMethod: primaryPayment?.method || 'CASH',
        isExpired: paymentQr?.isExpired || false,
        expiresAt: paymentQr?.expiresAt || null,
        paidAt: primaryPayment?.status === 'PAID' ? primaryPayment.paidAt : null,
        transactionCode: primaryPayment?.transactionCode || '',
        paymentQr,
        autoSyncEnabled,
        syncError: syncResult?.error || null,
      },
    });
  } catch (error) {
    console.error('Lỗi kiểm tra trạng thái thanh toán:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi kiểm tra thanh toán: ' + error.message,
    });
  }
};

// [POST] /client/orders/:id/refresh-qr
module.exports.refreshPaymentQr = async (req, res) => {
  try {
    const order = await RentalOrder.findOne(
      buildOrderLookupQuery(req.params.id, req.user._id)
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy đơn thuê trang phục!',
      });
    }

    if (['CANCELLED', 'COMPLETED'].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Đơn hàng đã kết thúc, không thể tạo lại mã QR!',
      });
    }

    const primaryPayment = Array.isArray(order.payments) ? order.payments[0] : null;
    if (!primaryPayment || primaryPayment.method !== 'BANKING') {
      return res.status(400).json({
        success: false,
        message: 'Đơn hàng này không sử dụng phương thức chuyển khoản!',
      });
    }

    if (primaryPayment.status === 'PAID') {
      return res.status(400).json({
        success: false,
        message: 'Đơn hàng này đã được thanh toán thành công!',
      });
    }

    primaryPayment.expiresAt = getQrExpiryDate();
    await order.save();

    res.status(200).json({
      success: true,
      message: 'Đã tạo mã QR thanh toán mới (hiệu lực 10 phút).',
      data: buildPaymentQrInfo(order.toObject()),
    });
  } catch (error) {
    console.error('Lỗi tạo lại mã QR:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi tạo lại mã QR: ' + error.message,
    });
  }
};

// [POST] /client/orders/payment-webhook
module.exports.paymentWebhook = async (req, res) => {
  try {
    const expectedSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (expectedSecret) {
      const authHeader = String(req.headers.authorization || '');
      const headerToken = authHeader.replace(/^(Apikey|Bearer)\s+/i, '').trim();
      const customSecret = String(req.headers['x-webhook-secret'] || '').trim();
      if (headerToken !== expectedSecret && customSecret !== expectedSecret) {
        return res.status(401).json({
          success: false,
          message: 'Webhook secret không hợp lệ',
        });
      }
    }

    // Hỗ trợ payload từ SePay, Casso (mảng data) hoặc webhook tùy chỉnh
    const rawItems = Array.isArray(req.body?.data) ? req.body.data : [req.body || {}];
    const processed = [];

    for (const item of rawItems) {
      if (
        item.transferType &&
        !['in', 'credit'].includes(String(item.transferType).trim().toLowerCase())
      ) {
        continue;
      }

      const amount = Number(
        item.transferAmount ?? item.amount_in ?? item.amount ?? 0
      );
      const content =
        item.content ||
        item.description ||
        item.addInfo ||
        item.orderCode ||
        '';
      const orderCode =
        extractOrderCodeFromText(item.code) ||
        extractOrderCodeFromText(item.orderCode) ||
        extractOrderCodeFromText(content);

      if (!orderCode || amount <= 0) {
        continue;
      }

      const order = await RentalOrder.findOne({ orderCode, deleted: false });
      if (!order || order.orderStatus === 'CANCELLED') {
        continue;
      }

      const expectedAmount = Number(
        order.payments?.[0]?.amount ?? order.pricing?.totalPayment ?? 0
      );
      if (amount < expectedAmount) {
        continue;
      }

      const transactionCode = String(
        item.referenceCode || item.tid || item.transactionCode || item.id || ''
      ).trim();

      const result = await markOrderPaymentPaid(order, {
        transactionCode,
        source: 'WEBHOOK',
      });
      processed.push({
        orderCode: order.orderCode,
        alreadyPaid: result.alreadyPaid,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Đã tiếp nhận webhook thanh toán',
      processed,
    });
  } catch (error) {
    console.error('Lỗi xử lý payment webhook:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi xử lý webhook thanh toán: ' + error.message,
    });
  }
};
