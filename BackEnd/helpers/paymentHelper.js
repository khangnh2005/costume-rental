const Notification = require('../models/client/notification.model');

const BANK_CONFIG = {
  bankId: process.env.BANK_ID || 'VCB',
  bankBin: process.env.BANK_BIN || '970436',
  bankName: process.env.BANK_NAME || 'Vietcombank (VCB)',
  accountNo: process.env.BANK_ACCOUNT_NO || '1032879660',
  accountName: process.env.BANK_ACCOUNT_NAME || 'NGUYEN HOANG KHANG',
};

const QR_EXPIRY_MINUTES = Math.max(1, Number(process.env.QR_EXPIRY_MINUTES) || 10);

function getQrExpiryDate(fromDate = new Date()) {
  return new Date(fromDate.getTime() + QR_EXPIRY_MINUTES * 60 * 1000);
}

/**
 * Tạo URL ảnh VietQR với đúng số tiền, số tài khoản và nội dung chuyển khoản
 */
function buildVietQrUrl(amount, transferContent) {
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  const params = new URLSearchParams({
    amount: String(safeAmount),
    addInfo: transferContent || '',
    accountName: BANK_CONFIG.accountName,
  });
  return `https://img.vietqr.io/image/${BANK_CONFIG.bankId}-${BANK_CONFIG.accountNo}-compact2.png?${params.toString()}`;
}

/**
 * Tạo dữ liệu QR thanh toán chuẩn hóa trả về cho client
 */
function buildPaymentQrInfo(order) {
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
    bankId: BANK_CONFIG.bankId,
    bankBin: BANK_CONFIG.bankBin,
    bankName: BANK_CONFIG.bankName,
    accountNo: BANK_CONFIG.accountNo,
    accountName: BANK_CONFIG.accountName,
    amount,
    transferContent,
    qrUrl: buildVietQrUrl(amount, transferContent),
    expiryMinutes: QR_EXPIRY_MINUTES,
    expiresAt,
    isExpired,
    paymentStatus: primaryPayment.status || 'PENDING',
    transactionCode: primaryPayment.transactionCode || '',
    paidAt: primaryPayment.status === 'PAID' ? primaryPayment.paidAt || null : null,
  };
}

/**
 * Đánh dấu đơn hàng đã thanh toán thành công (idempotent) và tạo thông báo cho khách hàng
 */
async function markOrderPaymentPaid(order, { paymentId = null, transactionCode = '', source = 'WEBHOOK' } = {}) {
  if (!order) {
    return { alreadyPaid: false, order: null };
  }

  if (!Array.isArray(order.payments) || order.payments.length === 0) {
    order.payments = [
      {
        type: 'DEPOSIT_AND_RENTAL',
        amount: order.pricing?.totalPayment || 0,
        method: 'BANKING',
        status: 'PENDING',
        transactionCode: '',
        paidAt: new Date(),
      },
    ];
  }

  const targetPayment = paymentId
    ? order.payments.id(paymentId) || order.payments[0]
    : order.payments[0];

  if (!targetPayment) {
    return { alreadyPaid: false, order };
  }

  if (targetPayment.status === 'PAID') {
    return { alreadyPaid: true, order };
  }

  targetPayment.status = 'PAID';
  targetPayment.paidAt = new Date();
  if (transactionCode) {
    targetPayment.transactionCode = String(transactionCode).trim();
  }

  if (order.orderStatus === 'PENDING') {
    order.orderStatus = 'CONFIRMED';
  }

  await order.save();

  const amountText = new Intl.NumberFormat('vi-VN').format(
    targetPayment.amount || order.pricing?.totalPayment || 0
  );
  const methodText = targetPayment.method === 'CASH' ? 'tiền mặt' : 'chuyển khoản';

  if (order.userId) {
    await Notification.create({
      userId: order.userId,
      type: 'PAYMENT_SUCCESS',
      title: `Thanh toán đơn ${order.orderCode} thành công`,
      message: `Hệ thống đã nhận ${amountText}đ ${methodText} cho đơn thuê #${order.orderCode}${
        targetPayment.transactionCode ? ` (Mã GD: ${targetPayment.transactionCode})` : ''
      }. Đơn hàng của bạn đã được xác nhận!`,
      orderId: order._id,
      orderCode: order.orderCode,
    });
  }

  return { alreadyPaid: false, order, source };
}

module.exports = {
  BANK_CONFIG,
  QR_EXPIRY_MINUTES,
  getQrExpiryDate,
  buildVietQrUrl,
  buildPaymentQrInfo,
  markOrderPaymentPaid,
};
