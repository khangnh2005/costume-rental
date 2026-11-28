const RentalSlip = require('../models/client/slip.model');
const Notification = require('../models/client/notification.model');

function generateSlipCode(prefix) {
  const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${todayStr}-${randomSuffix}`;
}

/**
 * Kiểm tra đơn hàng có trả đúng hạn không (so sánh đến cuối ngày endDate)
 */
function checkReturnOnTime(endDateVal, actualReturnDateVal) {
  if (!endDateVal) return true;
  const dueEnd = new Date(endDateVal);
  dueEnd.setHours(23, 59, 59, 999);
  const actual = actualReturnDateVal ? new Date(actualReturnDateVal) : new Date();
  return actual.getTime() <= dueEnd.getTime();
}

/**
 * Tạo Phiếu Thuê cho đơn hàng mới (nếu chưa có) và gửi thông báo cho người dùng
 */
async function createRentalSlipForOrder(order, paymentMethod = 'CASH', { notifyUser = true } = {}) {
  const existing = await RentalSlip.findOne({
    orderId: order._id,
    slipType: 'RENTAL',
    deleted: false,
  }).lean();

  if (existing) {
    return existing;
  }

  const slipCode = generateSlipCode('PT');
  const slip = await RentalSlip.create({
    slipCode,
    slipType: 'RENTAL',
    orderId: order._id,
    orderCode: order.orderCode,
    userId: order.userId,
    customerSnapshot: {
      fullName: order.customerSnapshot?.fullName || '',
      phone: order.customerSnapshot?.phone || '',
      shippingAddress: order.customerSnapshot?.shippingAddress || '',
    },
    rentalPeriod: {
      startDate: order.rentalPeriod?.startDate,
      endDate: order.rentalPeriod?.endDate,
      actualReturnDate: null,
      rentalDays: order.rentalPeriod?.rentalDays || 1,
    },
    items: (order.items || []).map((item) => ({
      costumeId: item.costumeId,
      title: item.title,
      size: item.size || 'FreeSize',
      quantity: item.quantity || 1,
      image: item.image || '',
      dailyPrice: item.dailyPrice || 0,
      depositPrice: item.depositPrice || 0,
      subtotalRental: item.subtotalRental || 0,
      subtotalDeposit: item.subtotalDeposit || 0,
    })),
    pricing: {
      totalRental: order.pricing?.totalRental || 0,
      totalDeposit: order.pricing?.totalDeposit || 0,
      penaltyFee: 0,
      refundDeposit: 0,
      totalPayment: order.pricing?.totalPayment || 0,
    },
    paymentMethod,
    notes: order.notes || '',
    issuedBy: 'Hệ thống HK Outfit',
    issuedAt: new Date(),
  });

  if (notifyUser && order.userId) {
    await Notification.create({
      userId: order.userId,
      type: 'RENTAL_SLIP',
      title: `Phiếu thuê ${slipCode} đã được lập`,
      message: `Đơn thuê #${order.orderCode} đã được tạo kèm phiếu thuê ${slipCode}. Vui lòng kiểm tra thông tin nhận và trả đồ đúng hạn.`,
      orderId: order._id,
      orderCode: order.orderCode,
      slipId: slip._id,
      slipCode,
      slipType: 'RENTAL',
    });
  }

  return slip.toObject ? slip.toObject() : slip;
}

/**
 * Tạo Phiếu Trả cho đơn hàng đã hoàn tất (và gửi thông báo về trang chủ cho người dùng)
 */
async function createReturnSlipForOrder(order, options = {}) {
  const {
    issuedBy = 'Admin HK Outfit',
    returnCondition = '',
    notes = '',
    notifyUser = true,
  } = options;

  const existing = await RentalSlip.findOne({
    orderId: order._id,
    slipType: 'RETURN',
    deleted: false,
  }).lean();

  if (existing) {
    return { slip: existing, created: false };
  }

  const rentalSlip = await RentalSlip.findOne({
    orderId: order._id,
    slipType: 'RENTAL',
    deleted: false,
  }).lean();

  const actualReturnDate = order.rentalPeriod?.actualReturnDate || new Date();
  const isOnTime = checkReturnOnTime(order.rentalPeriod?.endDate, actualReturnDate);
  const slipCode = generateSlipCode('PTR');

  const conditionText =
    returnCondition ||
    (isOnTime
      ? 'Trả đúng hạn - Hoàn tất kiểm tra trang phục'
      : 'Trả quá hạn - Đã xử lý hoàn tất');

  const slip = await RentalSlip.create({
    slipCode,
    slipType: 'RETURN',
    orderId: order._id,
    orderCode: order.orderCode,
    relatedRentalSlipCode: rentalSlip?.slipCode || '',
    userId: order.userId?._id || order.userId,
    customerSnapshot: {
      fullName: order.customerSnapshot?.fullName || '',
      phone: order.customerSnapshot?.phone || '',
      shippingAddress: order.customerSnapshot?.shippingAddress || '',
    },
    rentalPeriod: {
      startDate: order.rentalPeriod?.startDate,
      endDate: order.rentalPeriod?.endDate,
      actualReturnDate,
      rentalDays: order.rentalPeriod?.rentalDays || 1,
    },
    items: (order.items || []).map((item) => ({
      costumeId: item.costumeId,
      title: item.title,
      size: item.size || 'FreeSize',
      quantity: item.quantity || 1,
      image: item.image || '',
      dailyPrice: item.dailyPrice || 0,
      depositPrice: item.depositPrice || 0,
      subtotalRental: item.subtotalRental || 0,
      subtotalDeposit: item.subtotalDeposit || 0,
    })),
    pricing: {
      totalRental: order.pricing?.totalRental || 0,
      totalDeposit: order.pricing?.totalDeposit || 0,
      penaltyFee: order.pricing?.penaltyFee || 0,
      refundDeposit: order.pricing?.refundDeposit || 0,
      totalPayment: order.pricing?.totalPayment || 0,
    },
    paymentMethod: order.payments?.[0]?.method || 'CASH',
    isOnTime,
    returnCondition: conditionText,
    notes: notes || order.notes || '',
    issuedBy,
    issuedAt: new Date(),
  });

  const targetUserId = order.userId?._id || order.userId;
  if (notifyUser && targetUserId) {
    const refundFormatted = new Intl.NumberFormat('vi-VN').format(
      order.pricing?.refundDeposit || 0
    );
    await Notification.create({
      userId: targetUserId,
      type: 'RETURN_SLIP',
      title: isOnTime
        ? `Phiếu trả ${slipCode} (Trả đúng hạn)`
        : `Phiếu trả ${slipCode} đã được xác nhận`,
      message: isOnTime
        ? `Bạn đã hoàn tất thủ tục thuê và trả đồ đúng hạn cho đơn #${order.orderCode}. Admin đã gửi phiếu trả ${slipCode} (Hoàn cọc: ${refundFormatted} đ).`
        : `Đơn thuê #${order.orderCode} đã hoàn tất thủ tục trả đồ. Admin đã gửi phiếu trả ${slipCode} đến bạn.`,
      orderId: order._id,
      orderCode: order.orderCode,
      slipId: slip._id,
      slipCode,
      slipType: 'RETURN',
    });
  }

  return { slip: slip.toObject ? slip.toObject() : slip, created: true };
}

/**
 * Gắn rentalSlip và returnSlip vào danh sách đơn hàng (hoặc 1 đơn)
 */
async function attachSlipsToOrders(orders) {
  const isArray = Array.isArray(orders);
  const list = isArray ? orders : orders ? [orders] : [];
  if (list.length === 0) return isArray ? [] : null;

  const orderIds = list.map((o) => o._id);
  const slips = await RentalSlip.find({
    orderId: { $in: orderIds },
    deleted: false,
  })
    .sort({ createdAt: -1 })
    .lean();

  const slipMap = {};
  slips.forEach((s) => {
    const key = s.orderId.toString();
    if (!slipMap[key]) slipMap[key] = {};
    if (s.slipType === 'RENTAL' && !slipMap[key].rentalSlip) {
      slipMap[key].rentalSlip = s;
    } else if (s.slipType === 'RETURN' && !slipMap[key].returnSlip) {
      slipMap[key].returnSlip = s;
    }
  });

  const enriched = list.map((order) => {
    const plain = order.toObject ? order.toObject() : { ...order };
    const matched = slipMap[plain._id.toString()] || {};
    plain.rentalSlip = matched.rentalSlip || null;
    plain.returnSlip = matched.returnSlip || null;
    return plain;
  });

  return isArray ? enriched : enriched[0];
}

module.exports = {
  generateSlipCode,
  checkReturnOnTime,
  createRentalSlipForOrder,
  createReturnSlipForOrder,
  attachSlipsToOrders,
};
