export const ORDER_STATUS_CONFIG = {
  PENDING: {
    label: 'Chờ xác nhận',
    bg: '#fef3c7',
    color: '#b45309',
  },
  CONFIRMED: {
    label: 'Đã xác nhận',
    bg: '#dbeafe',
    color: '#1d4ed8',
  },
  SHIPPING: {
    label: 'Đang giao đồ',
    bg: '#e0e7ff',
    color: '#4338ca',
  },
  RENTING: {
    label: 'Đang thuê',
    bg: '#fae8ff',
    color: '#a21caf',
  },
  CHECKING: {
    label: 'Kiểm tra trả đồ',
    bg: '#ffedd5',
    color: '#c2410c',
  },
  COMPLETED: {
    label: 'Hoàn tất',
    bg: '#dcfce7',
    color: '#15803d',
  },
  CANCELLED: {
    label: 'Đã hủy',
    bg: '#fee2e2',
    color: '#b91c1c',
  },
};

export const ORDER_FLOW_STEPS = [
  'PENDING',
  'CONFIRMED',
  'SHIPPING',
  'RENTING',
  'CHECKING',
  'COMPLETED',
];

export const ORDER_TABS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PENDING', label: 'Chờ xác nhận' },
  { key: 'CONFIRMED', label: 'Đã xác nhận' },
  { key: 'SHIPPING', label: 'Đang giao' },
  { key: 'RENTING', label: 'Đang thuê' },
  { key: 'CHECKING', label: 'Kiểm tra trả đồ' },
  { key: 'COMPLETED', label: 'Hoàn tất' },
  { key: 'CANCELLED', label: 'Đã hủy' },
];

export const PAYMENT_TYPE_LABELS = {
  DEPOSIT: 'Tiền cọc',
  RENTAL: 'Tiền thuê',
  DEPOSIT_AND_RENTAL: 'Thuê & Cọc',
  REFUND: 'Hoàn cọc',
  PENALTY: 'Phí phạt',
};

export const PAYMENT_METHOD_LABELS = {
  CASH: 'Tiền mặt',
  VNPAY: 'VNPAY',
  MOMO: 'MoMo',
  BANKING: 'Chuyển khoản',
};

export const PAYMENT_STATUS_CONFIG = {
  PENDING: { label: 'Chờ thanh toán', bg: '#fef3c7', color: '#b45309' },
  PAID: { label: 'Đã thanh toán', bg: '#dcfce7', color: '#15803d' },
  FAILED: { label: 'Thất bại', bg: '#fee2e2', color: '#b91c1c' },
  REFUNDED: { label: 'Đã hoàn tiền', bg: '#e0f2fe', color: '#0369a1' },
};

export function formatCurrency(amount) {
  return `${(Number(amount) || 0).toLocaleString('vi-VN')} đ`;
}

export function formatDate(dateVal) {
  if (!dateVal) return '—';
  return new Date(dateVal).toLocaleDateString('vi-VN');
}

export function formatDateTime(dateVal) {
  if (!dateVal) return '—';
  return new Date(dateVal).toLocaleString('vi-VN');
}

/**
 * Chuyển giá trị Date sang chuỗi YYYY-MM-DD theo múi giờ local để bind vào <input type="date">
 */
export function toDateInputValue(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Lấy giao dịch đại diện cho trạng thái thanh toán chính của đơn hàng.
 * Ưu tiên giao dịch thu tiền (thuê/cọc) đã thanh toán nếu có nhiều bản ghi.
 */
export function getOrderPrimaryPayment(order) {
  const payments = Array.isArray(order?.payments) ? order.payments : [];
  if (payments.length === 0) return null;

  const initialTypes = ['DEPOSIT_AND_RENTAL', 'RENTAL', 'DEPOSIT'];
  const paidInitial = payments.find(
    (p) => initialTypes.includes(p.type) && p.status === 'PAID'
  );
  if (paidInitial) return paidInitial;

  const firstInitial = payments.find((p) => initialTypes.includes(p.type));
  return firstInitial || payments[0];
}
