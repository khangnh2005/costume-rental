const RentalOrder = require('../../models/client/order.model');
const RentalSlip = require('../../models/client/slip.model');
const { restoreOrderStock } = require('../../helpers/stockHelper');
const {
  attachSlipsToOrders,
  createReturnSlipForOrder,
  checkReturnOnTime,
} = require('../../helpers/slipHelper');
const { markOrderPaymentPaid } = require('../../helpers/paymentHelper');

function toLocalDateStr(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const VALID_ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'SHIPPING',
  'RENTING',
  'CHECKING',
  'COMPLETED',
  'CANCELLED',
];

const TERMINAL_STATUSES = ['COMPLETED', 'CANCELLED'];

/**
 * Thống kê số lượng đơn hàng theo từng trạng thái và doanh thu thuê
 */
async function getOrderSummary() {
  const statusAggregation = await RentalOrder.aggregate([
    { $match: { deleted: false } },
    {
      $group: {
        _id: '$orderStatus',
        count: { $sum: 1 },
        rentalRevenue: { $sum: '$pricing.totalRental' },
      },
    },
  ]);

  const counts = {
    ALL: 0,
    PENDING: 0,
    CONFIRMED: 0,
    SHIPPING: 0,
    RENTING: 0,
    CHECKING: 0,
    COMPLETED: 0,
    CANCELLED: 0,
  };

  let totalRevenue = 0;
  statusAggregation.forEach((row) => {
    if (row._id && counts[row._id] !== undefined) {
      counts[row._id] = row.count;
    }
    counts.ALL += row.count;
    if (row._id !== 'CANCELLED') {
      totalRevenue += row.rentalRevenue || 0;
    }
  });

  return { counts, totalRevenue };
}

// [GET] /admin/orders
module.exports.index = async (req, res) => {
  try {
    const { status, keyword } = req.query;

    const query = { deleted: false };

    if (status && status !== 'ALL' && VALID_ORDER_STATUSES.includes(status)) {
      query.orderStatus = status;
    }

    if (keyword && keyword.trim()) {
      const regex = new RegExp(keyword.trim(), 'i');
      query.$or = [
        { orderCode: regex },
        { 'customerSnapshot.fullName': regex },
        { 'customerSnapshot.phone': regex },
      ];
    }

    const [orders, summary] = await Promise.all([
      RentalOrder.find(query)
        .populate('userId', 'fullName email phone')
        .sort({ createdAt: -1 })
        .lean(),
      getOrderSummary(),
    ]);

    const enrichedOrders = await attachSlipsToOrders(orders);

    res.json({
      success: true,
      data: enrichedOrders,
      summary,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi lấy danh sách đơn hàng: ' + error.message,
    });
  }
};

// [GET] /admin/orders/detail/:id
module.exports.detail = async (req, res) => {
  try {
    const { id } = req.params;

    const query = { deleted: false };
    if (id.startsWith('THUE-')) {
      query.orderCode = id;
    } else {
      query._id = id;
    }

    const order = await RentalOrder.findOne(query)
      .populate('userId', 'fullName email phone address')
      .lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy đơn hàng',
      });
    }

    const enrichedOrder = await attachSlipsToOrders(order);

    res.json({
      success: true,
      data: enrichedOrder,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi lấy chi tiết đơn hàng: ' + error.message,
    });
  }
};

// [PATCH] /admin/orders/update-status/:id
module.exports.updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      orderStatus,
      notes,
      actualReturnDate,
      penaltyFee,
      refundDeposit,
    } = req.body;

    const order = await RentalOrder.findOne({
      _id: id,
      deleted: false,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy đơn hàng',
      });
    }

    const previousStatus = order.orderStatus;
    const nextStatus = orderStatus || previousStatus;

    if (!VALID_ORDER_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Trạng thái đơn hàng không hợp lệ',
      });
    }

    // Không cho phép đổi từ trạng thái kết thúc (Hoàn tất / Đã hủy) sang trạng thái khác để tránh sai lệch tồn kho
    if (
      TERMINAL_STATUSES.includes(previousStatus) &&
      nextStatus !== previousStatus
    ) {
      return res.status(400).json({
        success: false,
        message: `Đơn hàng đã ở trạng thái "${
          previousStatus === 'COMPLETED' ? 'Hoàn tất' : 'Đã hủy'
        }", không thể chuyển sang trạng thái khác`,
      });
    }

    const updateFields = {
      orderStatus: nextStatus,
    };

    // Cập nhật ghi chú nếu có truyền lên
    if (notes !== undefined) {
      updateFields.notes = String(notes).trim();
    }

    // Cập nhật ngày trả thực tế nếu có hoặc khi chuyển sang CHECKING/COMPLETED
    if (actualReturnDate) {
      const parsedActual = new Date(actualReturnDate);
      if (Number.isNaN(parsedActual.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Ngày trả thực tế không hợp lệ',
        });
      }
      const startDateStr = toLocalDateStr(order.rentalPeriod?.startDate);
      const actualDateStr = toLocalDateStr(parsedActual);
      if (startDateStr && actualDateStr < startDateStr) {
        return res.status(400).json({
          success: false,
          message: 'Ngày trả thực tế không thể trước ngày bắt đầu thuê',
        });
      }
      updateFields['rentalPeriod.actualReturnDate'] = parsedActual;
    } else if (
      ['CHECKING', 'COMPLETED'].includes(nextStatus) &&
      !order.rentalPeriod?.actualReturnDate
    ) {
      updateFields['rentalPeriod.actualReturnDate'] = new Date();
    } else if (actualReturnDate !== undefined && !['CHECKING', 'COMPLETED'].includes(nextStatus)) {
      updateFields['rentalPeriod.actualReturnDate'] = null;
    }

    // Cập nhật phí phạt và tiền hoàn cọc
    const currentPenalty =
      penaltyFee !== undefined
        ? Math.max(0, Number(penaltyFee) || 0)
        : Number(order.pricing?.penaltyFee) || 0;

    if (penaltyFee !== undefined) {
      updateFields['pricing.penaltyFee'] = currentPenalty;
    }

    if (refundDeposit !== undefined) {
      updateFields['pricing.refundDeposit'] = Math.max(0, Number(refundDeposit) || 0);
    } else if (nextStatus === 'COMPLETED' && previousStatus !== 'COMPLETED') {
      const totalDeposit = Number(order.pricing?.totalDeposit) || 0;
      if (!order.pricing?.refundDeposit) {
        updateFields['pricing.refundDeposit'] = Math.max(0, totalDeposit - currentPenalty);
      }
    }

    const isAlreadyTerminal = TERMINAL_STATUSES.includes(previousStatus);

    // Cập nhật trạng thái nguyên tử:
    // - Nếu đơn chưa kết thúc: chặn bởi $nin TERMINAL_STATUSES để chống hoàn kho 2 lần
    // - Nếu đơn đã kết thúc và giữ nguyên trạng thái: chỉ cập nhật thông tin bổ sung (ngày trả, phí phạt, hoàn cọc, ghi chú)
    const updatedOrderDoc = await RentalOrder.findOneAndUpdate(
      isAlreadyTerminal
        ? { _id: id, deleted: false, orderStatus: previousStatus }
        : { _id: id, deleted: false, orderStatus: { $nin: TERMINAL_STATUSES } },
      {
        $set: updateFields,
      },
      { new: true }
    );

    if (!updatedOrderDoc) {
      return res.status(409).json({
        success: false,
        message: 'Đơn hàng vừa được xử lý hoàn tất hoặc hủy trước đó, không thể cập nhật lại!',
      });
    }

    // Chỉ hoàn lại tồn kho khi đơn lần đầu chuyển sang trạng thái kết thúc (COMPLETED / CANCELLED)
    if (!isAlreadyTerminal && TERMINAL_STATUSES.includes(nextStatus)) {
      await restoreOrderStock(updatedOrderDoc.items);
    }

    // Nếu đơn hoàn tất và trả đúng hạn -> tự động lập Phiếu Trả (khi mới chuyển sang COMPLETED)
    // Nếu đã có Phiếu Trả và admin sửa ngày trả thực tế -> đồng bộ lại ngày trả trên Phiếu Trả
    let autoReturnSlip = null;
    if (nextStatus === 'COMPLETED') {
      const isOnTime = checkReturnOnTime(
        updatedOrderDoc.rentalPeriod?.endDate,
        updatedOrderDoc.rentalPeriod?.actualReturnDate
      );
      if (!isAlreadyTerminal && isOnTime) {
        const result = await createReturnSlipForOrder(updatedOrderDoc, {
          issuedBy: 'Admin HK Outfit',
          notifyUser: true,
        });
        autoReturnSlip = result.slip;
      } else if (isAlreadyTerminal && updateFields['rentalPeriod.actualReturnDate']) {
        await RentalSlip.updateOne(
          { orderId: updatedOrderDoc._id, slipType: 'RETURN', deleted: false },
          {
            $set: {
              'rentalPeriod.actualReturnDate': updatedOrderDoc.rentalPeriod.actualReturnDate,
              isOnTime,
            },
          }
        );
      }
    }

    const [updatedOrder, summary] = await Promise.all([
      RentalOrder.findById(order._id)
        .populate('userId', 'fullName email phone address')
        .lean(),
      getOrderSummary(),
    ]);

    const enrichedOrder = await attachSlipsToOrders(updatedOrder);

    res.json({
      success: true,
      message: autoReturnSlip
        ? `Cập nhật đơn hoàn tất thành công! Đã tự động lập phiếu trả ${autoReturnSlip.slipCode} và gửi thông báo cho khách hàng.`
        : 'Cập nhật trạng thái đơn hàng thành công',
      data: enrichedOrder,
      returnSlip: autoReturnSlip,
      summary,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi cập nhật đơn hàng: ' + error.message,
    });
  }
};

// [PATCH] /admin/orders/update-payment/:id
module.exports.updatePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentId, status, transactionCode, newPayment } = req.body;

    const order = await RentalOrder.findOne({
      _id: id,
      deleted: false,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy đơn hàng',
      });
    }

    const validPaymentStatuses = ['PENDING', 'PAID', 'FAILED', 'REFUNDED'];

    if (paymentId) {
      const targetPayment = order.payments.id(paymentId);
      if (!targetPayment) {
        return res.status(404).json({
          success: false,
          message: 'Không tìm thấy giao dịch thanh toán',
        });
      }

      if (status === 'PAID' && targetPayment.status !== 'PAID') {
        await markOrderPaymentPaid(order, {
          paymentId,
          transactionCode:
            transactionCode !== undefined
              ? String(transactionCode).trim()
              : targetPayment.transactionCode || '',
          source: 'ADMIN',
        });
      } else {
        if (status && validPaymentStatuses.includes(status)) {
          targetPayment.status = status;
        }
        if (transactionCode !== undefined) {
          targetPayment.transactionCode = String(transactionCode).trim();
        }
      }
    } else if (newPayment) {
      const validTypes = ['DEPOSIT', 'RENTAL', 'DEPOSIT_AND_RENTAL', 'REFUND', 'PENALTY'];
      const validMethods = ['CASH', 'VNPAY', 'MOMO', 'BANKING'];
      const amount = Number(newPayment.amount);

      if (!amount || amount <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Số tiền giao dịch phải lớn hơn 0',
        });
      }

      const resolvedType = validTypes.includes(newPayment.type) ? newPayment.type : 'REFUND';
      const resolvedMethod = validMethods.includes(newPayment.method) ? newPayment.method : 'CASH';
      const resolvedStatus = validPaymentStatuses.includes(newPayment.status)
        ? newPayment.status
        : 'PAID';
      const resolvedCode = newPayment.transactionCode
        ? String(newPayment.transactionCode).trim()
        : '';

      // Nếu admin ghi nhận giao dịch thu tiền ban đầu đã thanh toán trong khi đang có giao dịch PENDING cùng loại,
      // cập nhật trực tiếp giao dịch PENDING đó để tránh sinh 2 dòng trùng lặp khiến danh sách hiển thị sai trạng thái.
      const pendingSameType =
        resolvedStatus === 'PAID' &&
        ['DEPOSIT', 'RENTAL', 'DEPOSIT_AND_RENTAL'].includes(resolvedType)
          ? (order.payments || []).find(
              (p) => p.type === resolvedType && p.status === 'PENDING'
            )
          : null;

      if (pendingSameType) {
        pendingSameType.amount = amount;
        pendingSameType.method = resolvedMethod;
        await markOrderPaymentPaid(order, {
          paymentId: pendingSameType._id,
          transactionCode: resolvedCode,
          source: 'ADMIN',
        });
      } else {
        order.payments.push({
          type: resolvedType,
          amount,
          method: resolvedMethod,
          status: resolvedStatus,
          transactionCode: resolvedCode,
          paidAt: new Date(),
        });
      }
    } else {
      return res.status(400).json({
        success: false,
        message: 'Dữ liệu cập nhật thanh toán không hợp lệ',
      });
    }

    await order.save();

    const updatedOrder = await RentalOrder.findById(order._id)
      .populate('userId', 'fullName email phone address')
      .lean();

    res.json({
      success: true,
      message: 'Cập nhật thông tin thanh toán thành công',
      data: updatedOrder,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi cập nhật thanh toán: ' + error.message,
    });
  }
};

// [PATCH] /admin/orders/delete/:id
module.exports.deleteItem = async (req, res) => {
  try {
    const { id } = req.params;

    const deletedOrder = await RentalOrder.findOneAndUpdate(
      {
        _id: id,
        deleted: false,
      },
      {
        $set: { deleted: true },
      },
      { new: false }
    );

    if (!deletedOrder) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy đơn hàng để xóa',
      });
    }

    // Nếu đơn đang giữ tồn kho thì hoàn kho trước khi xóa mềm
    if (!TERMINAL_STATUSES.includes(deletedOrder.orderStatus)) {
      await restoreOrderStock(deletedOrder.items);
    }

    const summary = await getOrderSummary();

    res.json({
      success: true,
      message: 'Xóa đơn hàng thành công',
      summary,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi khi xóa đơn hàng: ' + error.message,
    });
  }
};
