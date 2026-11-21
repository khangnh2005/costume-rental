const RentalOrder = require('../../models/client/order.model');
const Costume = require('../../models/admin/costume.model');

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

    const processedItems = [];
    let totalRental = 0;
    let totalDeposit = 0;

    for (const item of items) {
      const quantity = Math.max(1, parseInt(item.quantity) || 1);
      const costume = await Costume.findOne({
        _id: item.costumeId,
        deleted: false,
      });

      if (!costume) {
        return res.status(404).json({
          success: false,
          message: `Trang phục "${item.title || item.costumeId}" không tồn tại hoặc đã bị xóa!`,
        });
      }

      if (costume.status !== 'active') {
        return res.status(400).json({
          success: false,
          message: `Trang phục "${costume.title}" hiện đang tạm ngừng cho thuê!`,
        });
      }

      if (costume.quantity < quantity) {
        return res.status(400).json({
          success: false,
          message: `Trang phục "${costume.title}" chỉ còn ${costume.quantity} bộ trong kho, không đủ số lượng yêu cầu (${quantity})!`,
        });
      }

      // Kiểm tra size nếu có
      let sizeTitle = item.size || 'FreeSize';
      let targetSize = null;
      if (costume.sizes && costume.sizes.length > 0) {
        targetSize = costume.sizes.find(
          (s) => s.sizeId === sizeTitle || s.title === sizeTitle
        );
        if (targetSize) {
          if (targetSize.quantity < quantity) {
            return res.status(400).json({
              success: false,
              message: `Trang phục "${costume.title}" size ${sizeTitle} chỉ còn ${targetSize.quantity} bộ!`,
            });
          }
        }
      }

      // Trừ số lượng kho
      costume.quantity -= quantity;
      if (targetSize) {
        targetSize.quantity -= quantity;
      }
      await costume.save();

      // Tính tiền
      const dailyPrice = costume.dailyRentalPrice || 0;
      const depositPrice = costume.depositPrice || (dailyPrice * 2);
      const subtotalRental = dailyPrice * rentalDays * quantity;
      const subtotalDeposit = depositPrice * quantity;

      totalRental += subtotalRental;
      totalDeposit += subtotalDeposit;

      processedItems.push({
        costumeId: costume._id,
        title: costume.title,
        size: sizeTitle,
        quantity,
        image: costume.images && costume.images.length > 0 ? costume.images[0] : '',
        dailyPrice,
        depositPrice,
        subtotalRental,
        subtotalDeposit,
      });
    }

    const totalPayment = totalRental + totalDeposit;

    // Sinh mã đơn hàng duy nhất
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderCode = `THUE-${todayStr}-${randomSuffix}`;

    const payments = [
      {
        type: 'DEPOSIT_AND_RENTAL',
        amount: totalPayment,
        method: paymentMethod,
        status: 'PENDING',
        transactionCode: '',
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

    res.status(201).json({
      success: true,
      message: 'Đặt thuê trang phục thành công! HK OUTFIT sẽ liên hệ xác nhận sớm nhất.',
      data: newOrder,
    });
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

    const orders = await RentalOrder.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: orders,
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

    const order = await RentalOrder.findOne(query);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy thông tin đơn thuê trang phục này!',
      });
    }

    res.status(200).json({
      success: true,
      data: order,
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

    const order = await RentalOrder.findOne({
      _id: id,
      userId,
      deleted: false,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy đơn thuê trang phục cần hủy!',
      });
    }

    if (order.orderStatus !== 'PENDING') {
      return res.status(400).json({
        success: false,
        message: 'Chỉ có thể hủy đơn thuê khi đơn đang ở trạng thái "Chờ xác nhận"!',
      });
    }

    order.orderStatus = 'CANCELLED';
    await order.save();

    // Hoàn trả số lượng trang phục vào kho
    for (const item of order.items) {
      const costume = await Costume.findById(item.costumeId);
      if (costume) {
        costume.quantity += item.quantity;
        if (item.size && costume.sizes && costume.sizes.length > 0) {
          const targetSize = costume.sizes.find(
            (s) => s.sizeId === item.size || s.title === item.size
          );
          if (targetSize) {
            targetSize.quantity += item.quantity;
          }
        }
        await costume.save();
      }
    }

    res.status(200).json({
      success: true,
      message: 'Đã hủy đơn thuê trang phục thành công!',
      data: order,
    });
  } catch (error) {
    console.error('Lỗi khi hủy đơn thuê:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi hủy đơn thuê: ' + error.message,
    });
  }
};
