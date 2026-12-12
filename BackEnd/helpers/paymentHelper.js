const Notification = require('../models/client/notification.model');
const RentalOrder = require('../models/client/order.model');

/**
 * Đọc cấu hình ngân hàng động từ biến môi trường (fallback sang tài khoản mặc định)
 */
function getBankConfig() {
  return {
    bankId: process.env.BANK_ID || 'STB',
    bankBin: process.env.BANK_BIN || '970403',
    bankName: process.env.BANK_NAME || 'Sacombank (STB)',
    accountNo: process.env.BANK_ACCOUNT_NO || '0795194615',
    accountName: process.env.BANK_ACCOUNT_NAME || 'NGUYEN HOANG KHANG',
  };
}

/**
 * Đọc số phút hiệu lực của mã QR từ biến môi trường
 */
function getQrExpiryMinutes() {
  return Math.max(1, Number(process.env.QR_EXPIRY_MINUTES) || 10);
}

const BANK_CONFIG = getBankConfig();
const QR_EXPIRY_MINUTES = getQrExpiryMinutes();

function getQrExpiryDate(fromDate = new Date()) {
  return new Date(fromDate.getTime() + getQrExpiryMinutes() * 60 * 1000);
}

/**
 * Trích xuất mã đơn thuê (VD: THUE-20261212-6649) từ nội dung chuyển khoản ngân hàng
 * Hỗ trợ các biến thể mất dấu '-', thay bằng khoảng trắng hoặc dấu '.' từ app ngân hàng
 */
function extractOrderCodeFromText(text) {
  if (!text) return '';
  const match = String(text).match(/THUE[\s._-]*(\d{8})[\s._-]*(\d{4})/i);
  if (match) {
    return `THUE-${match[1]}-${match[2]}`;
  }
  return '';
}

/**
 * Tạo URL ảnh VietQR với đúng số tiền, số tài khoản và nội dung chuyển khoản
 */
function buildVietQrUrl(amount, transferContent) {
  const bankConfig = getBankConfig();
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  const params = new URLSearchParams({
    amount: String(safeAmount),
    addInfo: transferContent || '',
    accountName: bankConfig.accountName,
  });
  return `https://img.vietqr.io/image/${bankConfig.bankId}-${bankConfig.accountNo}-compact2.png?${params.toString()}`;
}

/**
 * Tạo dữ liệu QR thanh toán chuẩn hóa trả về cho client
 */
function buildPaymentQrInfo(order) {
  const bankConfig = getBankConfig();
  const qrExpiryMinutes = getQrExpiryMinutes();
  const primaryPayment = Array.isArray(order?.payments) ? order.payments[0] : null;
  if (!primaryPayment || primaryPayment.method !== 'BANKING') {
    return null;
  }

  const amount = Math.max(
    0,
    Math.round(Number(primaryPayment.amount ?? order?.pricing?.totalPayment) || 0)
  );
  const transferContent = order.orderCode || '';
  const expiresAt = primaryPayment.expiresAt || null;
  const isExpired =
    primaryPayment.status === 'PENDING' &&
    Boolean(expiresAt) &&
    new Date(expiresAt).getTime() <= Date.now();

  return {
    bankId: bankConfig.bankId,
    bankBin: bankConfig.bankBin,
    bankName: bankConfig.bankName,
    accountNo: bankConfig.accountNo,
    accountName: bankConfig.accountName,
    amount,
    transferContent,
    qrUrl: buildVietQrUrl(amount, transferContent),
    expiryMinutes: qrExpiryMinutes,
    expiresAt,
    isExpired,
    paymentStatus: primaryPayment.status || 'PENDING',
    transactionCode: primaryPayment.transactionCode || '',
    paidAt: primaryPayment.status === 'PAID' ? primaryPayment.paidAt || null : null,
  };
}

/**
 * Đánh dấu đơn hàng đã thanh toán thành công (nguyên tử, idempotent) và tạo thông báo cho khách hàng
 */
async function markOrderPaymentPaid(order, { paymentId = null, transactionCode = '', source = 'WEBHOOK' } = {}) {
  if (!order) {
    return { alreadyPaid: false, order: null };
  }

  const paidAt = new Date();
  const cleanCode = transactionCode ? String(transactionCode).trim() : '';

  // Trường hợp hiếm gặp đơn chưa có mảng payments: khởi tạo rồi lưu trực tiếp
  if (!Array.isArray(order.payments) || order.payments.length === 0) {
    order.payments = [
      {
        type: 'DEPOSIT_AND_RENTAL',
        amount: order.pricing?.totalPayment || 0,
        method: 'BANKING',
        status: 'PAID',
        transactionCode: cleanCode,
        paidAt,
      },
    ];
    if (order.orderStatus === 'PENDING') {
      order.orderStatus = 'CONFIRMED';
    }
    await order.save();

    const targetPayment = order.payments[0];
    const amountText = new Intl.NumberFormat('vi-VN').format(
      targetPayment.amount || order.pricing?.totalPayment || 0
    );
    if (order.userId) {
      await Notification.create({
        userId: order.userId,
        type: 'PAYMENT_SUCCESS',
        title: `Thanh toán đơn ${order.orderCode} thành công`,
        message: `Hệ thống đã nhận ${amountText}đ chuyển khoản cho đơn thuê #${order.orderCode}${
          targetPayment.transactionCode ? ` (Mã GD: ${targetPayment.transactionCode})` : ''
        }. Đơn hàng của bạn đã được xác nhận!`,
        orderId: order._id,
        orderCode: order.orderCode,
      });
    }
    return { alreadyPaid: false, order, source };
  }

  const targetPayment = paymentId
    ? (typeof order.payments.id === 'function'
        ? order.payments.id(paymentId)
        : order.payments.find((p) => String(p._id) === String(paymentId))) || order.payments[0]
    : order.payments[0];

  if (!targetPayment) {
    return { alreadyPaid: false, order };
  }

  if (targetPayment.status === 'PAID') {
    return { alreadyPaid: true, order };
  }

  const setFields = {
    'payments.$.status': 'PAID',
    'payments.$.paidAt': paidAt,
    'payments.$.amount': targetPayment.amount,
    'payments.$.method': targetPayment.method,
  };
  if (cleanCode) {
    setFields['payments.$.transactionCode'] = cleanCode;
  }
  if (order.orderStatus === 'PENDING') {
    setFields.orderStatus = 'CONFIRMED';
  }

  // Cập nhật nguyên tử trên DB để tránh trùng thông báo khi Webhook và SePay Sync chạy cùng lúc
  const updated = await RentalOrder.findOneAndUpdate(
    {
      _id: order._id,
      deleted: false,
      payments: {
        $elemMatch: {
          _id: targetPayment._id,
          status: { $ne: 'PAID' },
        },
      },
    },
    { $set: setFields },
    { new: true }
  );

  if (!updated) {
    return { alreadyPaid: true, order };
  }

  // Đồng bộ lại object trong bộ nhớ phòng trường hợp caller (như admin controller) gọi order.save() ngay sau đó
  targetPayment.status = 'PAID';
  targetPayment.paidAt = paidAt;
  if (cleanCode) {
    targetPayment.transactionCode = cleanCode;
  }
  if (order.orderStatus === 'PENDING') {
    order.orderStatus = 'CONFIRMED';
  }

  const amountText = new Intl.NumberFormat('vi-VN').format(
    targetPayment.amount || updated.pricing?.totalPayment || 0
  );
  const methodText = targetPayment.method === 'CASH' ? 'tiền mặt' : 'chuyển khoản';
  const effectiveCode = cleanCode || targetPayment.transactionCode || '';

  if (updated.userId) {
    await Notification.create({
      userId: updated.userId,
      type: 'PAYMENT_SUCCESS',
      title: `Thanh toán đơn ${updated.orderCode} thành công`,
      message: `Hệ thống đã nhận ${amountText}đ ${methodText} cho đơn thuê #${updated.orderCode}${
        effectiveCode ? ` (Mã GD: ${effectiveCode})` : ''
      }. Đơn hàng của bạn đã được xác nhận!`,
      orderId: updated._id,
      orderCode: updated.orderCode,
    });
  }

  return { alreadyPaid: false, order: updated, source };
}

module.exports = {
  BANK_CONFIG,
  QR_EXPIRY_MINUTES,
  getBankConfig,
  getQrExpiryMinutes,
  getQrExpiryDate,
  extractOrderCodeFromText,
  buildVietQrUrl,
  buildPaymentQrInfo,
  markOrderPaymentPaid,
};
