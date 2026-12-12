'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/app/context/AuthContext';
import { apiPost } from '@/app/lib/api';
import { getOptimizedImageUrl } from '@/app/lib/imageOptimizer';
import SlipModal from './SlipModal';
import BankTransferQrBox, { applyPaymentSuccessToOrder } from './BankTransferQrBox';
import '@/app/css/client/booking.css';

export default function BookingModal({
  costume,
  selectedSize = '',
  initialDays = 1,
  isOpen,
  onClose,
}) {
  const router = useRouter();
  const { user, token, isLoggedIn } = useAuth();

  // Helper tính ngày mặc định: startDate là ngày mai, endDate là startDate + initialDays
  const getTodayStr = (offsetDays = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().split('T')[0];
  };

  const [startDate, setStartDate] = useState(getTodayStr(1));
  const [endDate, setEndDate] = useState(getTodayStr(1 + Math.max(1, initialDays)));
  const [chosenSize, setChosenSize] = useState(selectedSize || '');
  const [quantity, setQuantity] = useState(1);
  const [receiveMethod, setReceiveMethod] = useState('DELIVERY'); // 'DELIVERY' hoặc 'STORE'
  const [shippingAddress, setShippingAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH'); // 'CASH' hoặc 'BANKING'
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);
  const [showSlipModal, setShowSlipModal] = useState(false);

  // Điền trước thông tin từ user
  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      setShippingAddress(user.address || '');
    }
  }, [user]);

  // Cập nhật size nếu props thay đổi
  useEffect(() => {
    if (costume) {
      if (selectedSize) {
        setChosenSize(selectedSize);
      } else if (costume.sizes && costume.sizes.length > 0) {
        const available = costume.sizes.find((s) => s.quantity > 0) || costume.sizes[0];
        setChosenSize(available.title || available.sizeId);
      } else {
        setChosenSize('FreeSize');
      }
    }
  }, [costume, selectedSize]);

  // Tính tồn kho tối đa theo size đang chọn
  const selectedSizeEntry = (costume?.sizes || []).find(
    (s) => (s.title || s.sizeId) === chosenSize
  );
  const maxAvailableQty = !costume
    ? 0
    : costume.status !== 'active'
    ? 0
    : costume.sizes && costume.sizes.length > 0
    ? Math.min(Number(costume.quantity) || 0, Number(selectedSizeEntry?.quantity) || 0)
    : Number(costume.quantity) || 0;
  const isOutOfStock = maxAvailableQty <= 0;

  useEffect(() => {
    if (maxAvailableQty > 0 && quantity > maxAvailableQty) {
      setQuantity(maxAvailableQty);
    }
  }, [chosenSize, maxAvailableQty, quantity]);

  if (!isOpen || !costume) return null;

  // Tính số ngày thuê
  const startD = new Date(startDate);
  const endD = new Date(endDate);
  let rentalDays = 1;
  if (!isNaN(startD.getTime()) && !isNaN(endD.getTime()) && endD >= startD) {
    const diffTime = Math.max(0, endD.getTime() - startD.getTime());
    rentalDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  }

  // Giá & cọc
  const dailyPrice = costume.dailyRentalPrice || 0;
  const depositPrice = costume.depositPrice || dailyPrice * 2;
  const totalRental = dailyPrice * rentalDays * quantity;
  const totalDeposit = depositPrice * quantity;
  const totalPayment = totalRental + totalDeposit;

  const formatPrice = (val) => new Intl.NumberFormat('vi-VN').format(val || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!fullName.trim()) {
      setErrorMsg('Vui lòng nhập họ và tên người nhận đồ!');
      return;
    }
    if (!phone.trim()) {
      setErrorMsg('Vui lòng nhập số điện thoại liên hệ!');
      return;
    }
    if (receiveMethod === 'DELIVERY' && !shippingAddress.trim()) {
      setErrorMsg('Vui lòng nhập địa chỉ nhận hàng giao tận nơi!');
      return;
    }

    if (endD < startD) {
      setErrorMsg('Ngày trả đồ phải sau hoặc bằng ngày nhận đồ!');
      return;
    }

    setLoading(true);

    const payload = {
      customerSnapshot: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        shippingAddress:
          receiveMethod === 'STORE'
            ? 'Nhận trực tiếp tại showroom HK Outfit (TP.HCM)'
            : shippingAddress.trim(),
      },
      rentalPeriod: {
        startDate,
        endDate,
      },
      items: [
        {
          costumeId: costume._id,
          size: chosenSize || 'FreeSize',
          sizeId:
            (costume.sizes || []).find(
              (s) => (s.title || s.sizeId) === chosenSize
            )?.sizeId || '',
          quantity,
        },
      ],
      paymentMethod,
      notes: notes.trim(),
    };

    try {
      const res = await apiPost('/client/orders', payload, {
        Authorization: `Bearer ${token}`,
      });

      if (res && res.success) {
        setCreatedOrder(res.data);
        window.dispatchEvent(new Event('hk-notifications-updated'));
      } else {
        setErrorMsg(res?.message || 'Không thể tạo đơn đặt thuê.');
      }
    } catch (err) {
      console.error('Lỗi khi đặt thuê:', err);
      const msg = err.response?.data?.message || err.message || 'Lỗi kết nối máy chủ.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="booking-modal-overlay" onClick={onClose}>
      <div className="booking-modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Nút đóng */}
        <button
          type="button"
          className="booking-modal-close"
          onClick={onClose}
          aria-label="Đóng"
        >
          ✕
        </button>

        {/* Chưa đăng nhập */}
        {!isLoggedIn ? (
          <div style={{ textAlign: 'center', padding: '30px 10px' }}>
            <div style={{ fontSize: '48px', marginBottom: '14px' }}>🔑</div>
            <h3 style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a', marginBottom: '8px' }}>
              Vui Lòng Đăng Nhập
            </h3>
            <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '24px', lineHeight: '1.6' }}>
              Để đặt thuê trang phục trực tuyến và đảm bảo quyền lợi bảo lưu tiền cọc, quý khách vui lòng đăng nhập tài khoản HK Outfit.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <Link href="/login" className="booking-submit-btn" style={{ textDecoration: 'none', width: 'auto', padding: '12px 24px' }}>
                Đăng Nhập Ngay
              </Link>
              <Link
                href="/register"
                style={{
                  padding: '12px 20px',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                  color: '#334155',
                  textDecoration: 'none',
                  fontWeight: '700',
                  fontSize: '14px',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                Đăng Ký Hội Viên
              </Link>
            </div>
          </div>
        ) : createdOrder ? (
          /* Màn hình Đặt Thuê Thành Công */
          <div className="booking-success-container">
            <div className="booking-success-icon">🎉</div>
            <h3 className="booking-success-title">Đặt Thuê Trang Phục Thành Công!</h3>
            <p style={{ color: '#64748b', fontSize: '14px', margin: '0 0 10px 0' }}>
              Cảm ơn bạn đã lựa chọn HK Outfit. Đơn hàng của bạn đã được ghi nhận và nhân viên sẽ liên hệ xác nhận trong ít phút.
            </p>

            <div className="booking-success-code">
              Mã Đơn Thuê: <span>{createdOrder.orderCode}</span>
            </div>

            {createdOrder.rentalSlip && (
              <div
                style={{
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  marginTop: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                  fontSize: '13.5px',
                }}
              >
                <span>
                  📄 Phiếu thuê đã lập: <strong style={{ color: '#1d4ed8' }}>{createdOrder.rentalSlip.slipCode}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setShowSlipModal(true)}
                  style={{
                    background: '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    fontWeight: 700,
                    fontSize: '12.5px',
                    cursor: 'pointer',
                  }}
                >
                  Xem Phiếu Thuê
                </button>
              </div>
            )}

            {/* Mã QR chuyển khoản VietQR nếu chọn BANKING */}
            {paymentMethod === 'BANKING' && (
              <BankTransferQrBox
                order={createdOrder}
                token={token}
                onPaymentSuccess={(data) => {
                  setCreatedOrder((prev) => applyPaymentSuccessToOrder(prev, data));
                }}
              />
            )}

            <div className="booking-success-actions">
              <button
                type="button"
                className="booking-success-btn-primary"
                onClick={() => {
                  onClose();
                  router.push('/profile?tab=orders');
                }}
              >
                📦 Xem Đơn Thuê Của Tôi
              </button>
              <button
                type="button"
                className="booking-success-btn-secondary"
                onClick={onClose}
              >
                Tiếp Tục Xem Đồ
              </button>
            </div>
          </div>
        ) : (
          /* Form Đặt Thuê */
          <form onSubmit={handleSubmit}>
            <div className="booking-header">
              <h2 className="booking-title">
                <span>⚡</span> Đặt Thuê Trang Phục Online
              </h2>
              <p className="booking-sub">
                Điền thông tin và thời gian thuê để shop giữ đồ và chuẩn bị chu đáo nhất cho bạn.
              </p>
            </div>

            {errorMsg && (
              <div
                style={{
                  background: '#fef2f2',
                  color: '#b91c1c',
                  border: '1px solid #fecaca',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  fontSize: '13.5px',
                  marginBottom: '16px',
                  fontWeight: 600,
                }}
              >
                ⚠️ {errorMsg}
              </div>
            )}

            {/* Tóm tắt trang phục */}
            <div className="booking-costume-card">
              {costume.images && costume.images[0] ? (
                <img
                  src={getOptimizedImageUrl(costume.images[0], { width: 160 })}
                  alt={costume.title}
                  className="booking-costume-thumb"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div
                  className="booking-costume-thumb"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '24px',
                  }}
                >
                  👗
                </div>
              )}
              <div className="booking-costume-info">
                <div className="booking-costume-name">{costume.title}</div>
                <div className="booking-costume-prices">
                  <span>
                    Thuê: <strong>{formatPrice(dailyPrice)} đ</strong> /ngày
                  </span>
                  <span>
                    Cọc: <strong>{formatPrice(depositPrice)} đ</strong> (hoàn lại)
                  </span>
                </div>
              </div>
            </div>

            {/* Chọn Size & Số lượng */}
            <div className="booking-dates-grid">
              <div className="booking-field-group">
                <label className="booking-field-label">Kích Cỡ (Size)</label>
                {costume.sizes && costume.sizes.length > 0 ? (
                  <select
                    className="booking-input"
                    value={chosenSize}
                    onChange={(e) => setChosenSize(e.target.value)}
                  >
                    {costume.sizes.map((s, idx) => (
                      <option
                        key={idx}
                        value={s.title || s.sizeId}
                        disabled={s.quantity <= 0}
                      >
                        Size {s.title || s.sizeId} {s.quantity > 0 ? `(còn ${s.quantity})` : '(hết hàng)'}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    className="booking-input"
                    value={chosenSize || 'FreeSize'}
                    readOnly
                  />
                )}
              </div>

              <div className="booking-field-group">
                <label className="booking-field-label">Số Lượng Thuê (Bộ)</label>
                <div style={{ display: 'flex', border: '1.5px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden' }}>
                  <button
                    type="button"
                    style={{ padding: '8px 14px', border: 'none', background: '#f8fafc', cursor: 'pointer', fontSize: '16px' }}
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    style={{ border: 'none', textAlign: 'center', width: '100%', fontWeight: '700', outline: 'none' }}
                    value={quantity}
                    readOnly
                  />
                  <button
                    type="button"
                    style={{
                      padding: '8px 14px',
                      border: 'none',
                      background: '#f8fafc',
                      cursor: quantity >= maxAvailableQty ? 'not-allowed' : 'pointer',
                      fontSize: '16px',
                      opacity: quantity >= maxAvailableQty ? 0.4 : 1,
                    }}
                    disabled={quantity >= maxAvailableQty}
                    onClick={() => setQuantity(Math.min(maxAvailableQty, quantity + 1))}
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Thời gian thuê: Ngày nhận & Ngày trả */}
            <div className="booking-section-title">
              <span>📅</span> Thời Gian Thuê Đồ ({rentalDays} ngày)
            </div>
            <div className="booking-dates-grid">
              <div className="booking-field-group">
                <label className="booking-field-label">
                  Ngày nhận đồ <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="date"
                  className="booking-input"
                  value={startDate}
                  min={getTodayStr(0)}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>

              <div className="booking-field-group">
                <label className="booking-field-label">
                  Ngày trả đồ <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="date"
                  className="booking-input"
                  value={endDate}
                  min={startDate || getTodayStr(0)}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Thông tin người nhận */}
            <div className="booking-section-title">
              <span>👤</span> Thông Tin Nhận Đồ
            </div>
            <div className="booking-dates-grid">
              <div className="booking-field-group">
                <label className="booking-field-label">
                  Họ và tên người nhận <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  className="booking-input"
                  placeholder="Họ tên người nhận..."
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="booking-field-group">
                <label className="booking-field-label">
                  Số điện thoại <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="tel"
                  className="booking-input"
                  placeholder="Số điện thoại liên hệ..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Phương thức nhận đồ */}
            <div className="booking-methods-grid">
              <label
                className={`booking-method-card ${receiveMethod === 'DELIVERY' ? 'active' : ''}`}
              >
                <input
                  type="radio"
                  name="receiveMethod"
                  checked={receiveMethod === 'DELIVERY'}
                  onChange={() => setReceiveMethod('DELIVERY')}
                />
                <div>
                  <div className="booking-method-title">🚚 Giao hàng tận nơi</div>
                  <div className="booking-method-desc">Giao theo địa chỉ bạn cung cấp</div>
                </div>
              </label>

              <label
                className={`booking-method-card ${receiveMethod === 'STORE' ? 'active' : ''}`}
              >
                <input
                  type="radio"
                  name="receiveMethod"
                  checked={receiveMethod === 'STORE'}
                  onChange={() => setReceiveMethod('STORE')}
                />
                <div>
                  <div className="booking-method-title">🏪 Đến lấy tại cửa hàng</div>
                  <div className="booking-method-desc">Showroom HK Outfit TP.HCM</div>
                </div>
              </label>
            </div>

            {receiveMethod === 'DELIVERY' && (
              <div className="booking-field-group" style={{ marginBottom: '14px' }}>
                <label className="booking-field-label">
                  Địa chỉ giao hàng <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  className="booking-input"
                  placeholder="Địa chỉ số nhà, tên đường, phường/xã..."
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  required={receiveMethod === 'DELIVERY'}
                />
              </div>
            )}

            {/* Phương thức thanh toán */}
            <div className="booking-section-title">
              <span>💳</span> Phương Thức Thanh Toán
            </div>
            <div className="booking-methods-grid">
              <label
                className={`booking-method-card ${paymentMethod === 'CASH' ? 'active' : ''}`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'CASH'}
                  onChange={() => setPaymentMethod('CASH')}
                />
                <div>
                  <div className="booking-method-title">💵 Tiền mặt khi nhận đồ</div>
                  <div className="booking-method-desc">Thanh toán cọc & thuê khi nhận</div>
                </div>
              </label>

              <label
                className={`booking-method-card ${paymentMethod === 'BANKING' ? 'active' : ''}`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'BANKING'}
                  onChange={() => setPaymentMethod('BANKING')}
                />
                <div>
                  <div className="booking-method-title">🏦 Chuyển khoản Sacombank</div>
                  <div className="booking-method-desc">Quét mã QR / Chuyển khoản online</div>
                </div>
              </label>
            </div>

            {/* Ghi chú */}
            <div className="booking-field-group" style={{ marginBottom: '16px' }}>
              <label className="booking-field-label">Ghi Chú Đơn Hàng (Tùy chọn)</label>
              <input
                type="text"
                className="booking-input"
                placeholder="Ví dụ: Cao 1m70 nặng 65kg, giao trước 9h sáng..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {/* Bảng tính chi phí */}
            <div className="booking-pricing-box">
              <div className="booking-pricing-row">
                <span>
                  Tiền thuê ({formatPrice(dailyPrice)} đ x {rentalDays} ngày x {quantity} bộ):
                </span>
                <strong>{formatPrice(totalRental)} đ</strong>
              </div>
              <div className="booking-pricing-row">
                <span>
                  Tiền đặt cọc ({formatPrice(depositPrice)} đ x {quantity} bộ):
                </span>
                <strong style={{ color: '#059669' }}>{formatPrice(totalDeposit)} đ</strong>
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', fontStyle: 'italic', marginBottom: '4px' }}>
                * Tiền cọc được hoàn trả 100% ngay khi quý khách trả trang phục nguyên vẹn.
              </div>
              <div className="booking-pricing-total">
                <span>Tổng Thanh Toán Dự Kiến:</span>
                <span>{formatPrice(totalPayment)} đ</span>
              </div>
            </div>

            {/* Nút gửi */}
            <button
              type="submit"
              className="booking-submit-btn"
              disabled={loading || isOutOfStock}
            >
              {isOutOfStock
                ? '⚠️ Trang Phục Hiện Đã Hết Hàng'
                : loading
                ? '⏳ Đang Xử Lý Đơn Thuê...'
                : '✨ Xác Nhận Đặt Thuê Trang Phục'}
            </button>
          </form>
        )}
      </div>

      {showSlipModal && createdOrder?.rentalSlip && (
        <SlipModal
          slip={createdOrder.rentalSlip}
          onClose={() => setShowSlipModal(false)}
        />
      )}
    </div>
  );
}
