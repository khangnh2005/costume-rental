'use client';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/app/context/AuthContext';
import { useCart } from '@/app/context/CartContext';
import { apiPost } from '@/app/lib/api';
import { getOptimizedImageUrl } from '@/app/lib/imageOptimizer';
import SlipModal from '@/app/(client)/components/SlipModal';
import BankTransferQrBox, { applyPaymentSuccessToOrder } from '@/app/(client)/components/BankTransferQrBox';
import '@/app/css/client/booking.css';

const itemKey = (item) => `${item.costumeId}::${(item.size || 'FreeSize').toLowerCase()}`;

export default function CartCheckoutPage() {
  const router = useRouter();
  const { user, token, isLoggedIn } = useAuth();
  const {
    cartItems,
    loading: cartLoading,
    updateCartItem,
    removeFromCart,
    clearCart,
    refreshCart,
  } = useCart();

  const getTodayStr = (offsetDays = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().split('T')[0];
  };

  // Danh sách các item được tick chọn để đặt thuê
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [startDate, setStartDate] = useState(getTodayStr(1));
  const [endDate, setEndDate] = useState(getTodayStr(2));
  const [receiveMethod, setReceiveMethod] = useState('DELIVERY');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);
  const [showSlipModal, setShowSlipModal] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || user.fullName || '');
      setPhone((prev) => prev || user.phone || '');
      setShippingAddress((prev) => prev || user.address || '');
    }
  }, [user]);

  // Mặc định chọn tất cả sản phẩm còn hàng khi giỏ thay đổi
  useEffect(() => {
    const validKeys = cartItems
      .filter((item) => item.isAvailable !== false && (item.availableQuantity ?? 1) > 0)
      .map(itemKey);
    setSelectedKeys((prev) => {
      if (prev.length === 0) return validKeys;
      const validSet = new Set(validKeys);
      const preserved = prev.filter((k) => validSet.has(k));
      return preserved.length > 0 ? preserved : validKeys;
    });
  }, [cartItems]);

  const startD = new Date(startDate);
  const endD = new Date(endDate);
  let rentalDays = 1;
  if (!isNaN(startD.getTime()) && !isNaN(endD.getTime()) && endD >= startD) {
    const diffTime = Math.max(0, endD.getTime() - startD.getTime());
    rentalDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  }

  const selectedItems = useMemo(
    () => cartItems.filter((item) => selectedKeys.includes(itemKey(item))),
    [cartItems, selectedKeys]
  );

  const pricing = useMemo(() => {
    return selectedItems.reduce(
      (acc, item) => {
        const qty = Math.max(1, Number(item.quantity) || 1);
        const daily = Number(item.dailyRentalPrice) || 0;
        const deposit = Number(item.depositPrice) || daily * 2;
        acc.totalQty += qty;
        acc.totalRental += daily * rentalDays * qty;
        acc.totalDeposit += deposit * qty;
        acc.totalPayment = acc.totalRental + acc.totalDeposit;
        return acc;
      },
      { totalQty: 0, totalRental: 0, totalDeposit: 0, totalPayment: 0 }
    );
  }, [selectedItems, rentalDays]);

  const formatPrice = (val) => new Intl.NumberFormat('vi-VN').format(val || 0);

  const toggleItemSelection = (item) => {
    const key = itemKey(item);
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const allAvailableKeys = cartItems
    .filter((i) => i.isAvailable !== false && (i.availableQuantity ?? 1) > 0)
    .map(itemKey);
  const isAllSelected =
    allAvailableKeys.length > 0 &&
    allAvailableKeys.every((k) => selectedKeys.includes(k));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedKeys([]);
    } else {
      setSelectedKeys(allAvailableKeys);
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!isLoggedIn) {
      setErrorMsg('Vui lòng đăng nhập tài khoản để hoàn tất đặt thuê trang phục!');
      return;
    }

    if (selectedItems.length === 0) {
      setErrorMsg('Vui lòng chọn ít nhất 1 trang phục trong giỏ để đặt thuê!');
      return;
    }

    if (!fullName.trim()) {
      setErrorMsg('Vui lòng nhập họ và tên người nhận đồ!');
      return;
    }

    if (!phone.trim()) {
      setErrorMsg('Vui lòng nhập số điện thoại liên hệ!');
      return;
    }

    if (receiveMethod === 'DELIVERY' && !shippingAddress.trim()) {
      setErrorMsg('Vui lòng nhập địa chỉ giao hàng!');
      return;
    }

    if (endD < startD) {
      setErrorMsg('Ngày trả đồ không thể trước ngày nhận đồ!');
      return;
    }

    setSubmitting(true);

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
      items: selectedItems.map((item) => ({
        costumeId: item.costumeId,
        size: item.size || 'FreeSize',
        sizeId: item.sizeId || '',
        quantity: item.quantity,
      })),
      paymentMethod,
      notes: notes.trim(),
      fromCart: true,
    };

    try {
      const res = await apiPost('/client/orders', payload, {
        Authorization: `Bearer ${token}`,
      });

      if (res && res.success) {
        setCreatedOrder(res.data);
        await refreshCart();
        window.dispatchEvent(new Event('hk-notifications-updated'));
      } else {
        setErrorMsg(res?.message || 'Không thể tạo đơn đặt thuê.');
      }
    } catch (err) {
      console.error('Lỗi đặt thuê từ giỏ:', err);
      const msg =
        err.response?.data?.message || err.message || 'Lỗi kết nối máy chủ.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Màn hình đặt thuê thành công
  if (createdOrder) {
    return (
      <div className="cart-page-wrapper">
        <div
          className="cart-card-panel"
          style={{ maxWidth: '720px', margin: '20px auto', padding: '36px 28px' }}
        >
          <div className="booking-success-container">
            <div className="booking-success-icon">🎉</div>
            <h2 className="booking-success-title">
              Đặt Thuê {createdOrder.items?.length || 1} Mẫu Trang Phục Thành Công!
            </h2>
            <p style={{ color: '#64748b', fontSize: '14.5px', margin: '0 0 12px 0' }}>
              Cảm ơn bạn đã lựa chọn HK Outfit. Toàn bộ sản phẩm đã được gộp chung vào một đơn thuê để thuận tiện giao nhận và hoàn cọc.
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
                  marginTop: '12px',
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

            {/* Danh sách trang phục trong đơn vừa tạo */}
            <div
              style={{
                textAlign: 'left',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '14px',
                margin: '16px 0',
                background: '#f8fafc',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '13.5px', marginBottom: '10px', color: '#1e293b' }}>
                📦 Danh sách trang phục ({createdOrder.rentalPeriod?.rentalDays || 1} ngày thuê):
              </div>
              {createdOrder.items?.map((it, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '13.5px',
                    padding: '6px 0',
                    borderBottom: idx < createdOrder.items.length - 1 ? '1px dashed #cbd5e1' : 'none',
                  }}
                >
                  <span>
                    <strong>{it.title}</strong> (Size {it.size} × {it.quantity})
                  </span>
                  <strong style={{ color: '#dc2626' }}>
                    {formatPrice((it.subtotalRental || 0) + (it.subtotalDeposit || 0))} đ
                  </strong>
                </div>
              ))}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: '10px',
                  paddingTop: '10px',
                  borderTop: '1px solid #cbd5e1',
                  fontWeight: 800,
                  fontSize: '15px',
                  color: '#dc2626',
                }}
              >
                <span>Tổng Thanh Toán (Thuê + Cọc):</span>
                <span>{formatPrice(createdOrder.pricing?.totalPayment)} đ</span>
              </div>
            </div>

            {paymentMethod === 'BANKING' && (
              <BankTransferQrBox
                order={createdOrder}
                token={token}
                onPaymentSuccess={(data) => {
                  setCreatedOrder((prev) => applyPaymentSuccessToOrder(prev, data));
                }}
              />
            )}

            <div style={{ display: 'flex', gap: '12px', marginTop: '24px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="booking-submit-btn"
                style={{ flex: 1 }}
                onClick={() => router.push('/profile?tab=orders')}
              >
                📦 Xem Đơn Thuê Của Tôi
              </button>
              <Link
                href="/costumes"
                style={{
                  flex: 1,
                  padding: '12px 18px',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                  background: '#ffffff',
                  fontWeight: '700',
                  color: '#475569',
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                Tiếp Tục Xem Trang Phục
              </Link>
            </div>
          </div>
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

  return (
    <div className="cart-page-wrapper">
      <nav className="costumes-breadcrumb" style={{ marginBottom: '16px' }}>
        <Link href="/">Trang Chủ</Link>
        <span>/</span>
        <Link href="/costumes">Bộ Sưu Tập</Link>
        <span>/</span>
        <span>Giỏ Thuê Trang Phục</span>
      </nav>

      <div className="cart-page-header">
        <div>
          <h1>🛍️ Giỏ Thuê Nhiều Trang Phục</h1>
          <p>
            Chọn nhiều mẫu trang phục, điều chỉnh size và số lượng để đặt thuê chung trong một đơn hàng.
          </p>
        </div>
        <Link
          href="/costumes"
          style={{
            padding: '10px 16px',
            borderRadius: '10px',
            border: '1.5px solid #cbd5e1',
            background: '#ffffff',
            color: '#1e293b',
            fontWeight: 700,
            fontSize: '13.5px',
            textDecoration: 'none',
          }}
        >
          + Chọn Thêm Trang Phục
        </Link>
      </div>

      {cartLoading ? (
        <div className="cart-card-panel" style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
          ⏳ Đang tải giỏ thuê của bạn...
        </div>
      ) : cartItems.length === 0 ? (
        <div className="cart-card-panel" style={{ textAlign: 'center', padding: '70px 20px' }}>
          <div style={{ fontSize: '54px', marginBottom: '12px' }}>🛍️</div>
          <h2 style={{ fontSize: '21px', fontWeight: 800, color: '#0f172a', margin: '0 0 8px 0' }}>
            Giỏ Thuê Đang Trống
          </h2>
          <p style={{ color: '#64748b', fontSize: '14.5px', maxWidth: '460px', margin: '0 auto 24px' }}>
            Bạn chưa thêm trang phục nào vào giỏ thuê. Hãy dạo quanh bộ sưu tập và bấm &ldquo;+ Giỏ thuê&rdquo; để gom nhiều bộ đồ cho sự kiện của mình!
          </p>
          <Link
            href="/costumes"
            className="booking-submit-btn"
            style={{ width: 'auto', display: 'inline-flex', padding: '12px 28px', textDecoration: 'none' }}
          >
            👗 Khám Phá Trang Phục Ngay
          </Link>
        </div>
      ) : (
        <div className="cart-page-grid">
          {/* Cột Trái: Danh sách sản phẩm trong giỏ */}
          <div className="cart-card-panel">
            <div className="cart-list-toolbar">
              <label className="cart-select-all-label">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={toggleSelectAll}
                />
                <span>
                  Chọn tất cả ({selectedItems.length}/{cartItems.length} mẫu)
                </span>
              </label>

              <button
                type="button"
                className="cart-clear-btn"
                onClick={() => {
                  if (window.confirm('Bạn có chắc muốn xóa toàn bộ giỏ thuê?')) {
                    clearCart();
                  }
                }}
              >
                🗑️ Xóa Giỏ Thuê
              </button>
            </div>

            <div>
              {cartItems.map((item) => {
                const key = itemKey(item);
                const isSelected = selectedKeys.includes(key);
                const hasSizes = Array.isArray(item.sizes) && item.sizes.length > 0;
                const maxQty = Number(item.availableQuantity) || 99;
                const isUnavailable = item.isAvailable === false || maxQty <= 0;
                const daily = Number(item.dailyRentalPrice) || 0;
                const deposit = Number(item.depositPrice) || daily * 2;
                const itemRentalTotal = daily * rentalDays * item.quantity;
                const itemDepositTotal = deposit * item.quantity;

                return (
                  <div key={key} className="cart-page-item">
                    <input
                      type="checkbox"
                      checked={isSelected && !isUnavailable}
                      disabled={isUnavailable}
                      onChange={() => toggleItemSelection(item)}
                      style={{ marginTop: '8px', width: '17px', height: '17px', cursor: 'pointer' }}
                    />

                    {item.image ? (
                      <img
                        src={getOptimizedImageUrl(item.image, { width: 200 })}
                        alt={item.title}
                        className="cart-page-item-thumb"
                      />
                    ) : (
                      <div
                        className="cart-page-item-thumb"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '28px',
                        }}
                      >
                        👗
                      </div>
                    )}

                    <div className="cart-page-item-body">
                      <div className="cart-page-item-top">
                        <Link
                          href={`/costumes/${item.slug || item.costumeId}`}
                          className="cart-page-item-title"
                        >
                          {item.title}
                        </Link>
                        <button
                          type="button"
                          className="cart-remove-btn"
                          onClick={() => removeFromCart(item.costumeId, item.size)}
                          title="Xóa sản phẩm"
                        >
                          ✕
                        </button>
                      </div>

                      <div className="cart-page-item-meta">
                        <span>
                          Đơn giá: <strong style={{ color: '#dc2626' }}>{formatPrice(daily)} đ</strong>/ngày
                        </span>
                        <span>
                          Tiền cọc: <strong style={{ color: '#059669' }}>{formatPrice(deposit)} đ</strong>/bộ
                        </span>
                        {item.color && <span>Màu: {item.color}</span>}
                        {isUnavailable ? (
                          <span style={{ color: '#dc2626', fontWeight: 700 }}>
                            ● Hết hàng
                          </span>
                        ) : (
                          <span style={{ color: '#64748b' }}>Còn {maxQty} bộ</span>
                        )}
                      </div>

                      <div className="cart-page-item-controls">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          {hasSizes ? (
                            <select
                              className="cart-size-select"
                              value={item.size}
                              onChange={(e) => {
                                const nextTitle = e.target.value;
                                const matched = item.sizes.find(
                                  (s) => (s.title || s.sizeId) === nextTitle
                                );
                                updateCartItem(item.costumeId, item.size, {
                                  size: nextTitle,
                                  sizeId: matched?.sizeId || '',
                                  quantity: item.quantity,
                                });
                              }}
                            >
                              {item.sizes.map((s, idx) => {
                                const sTitle = s.title || s.sizeId;
                                return (
                                  <option
                                    key={idx}
                                    value={sTitle}
                                    disabled={Number(s.quantity) <= 0}
                                  >
                                    Size {sTitle} (còn {s.quantity})
                                  </option>
                                );
                              })}
                            </select>
                          ) : (
                            <span
                              style={{
                                fontSize: '12.5px',
                                background: '#f1f5f9',
                                padding: '4px 10px',
                                borderRadius: '6px',
                                fontWeight: 600,
                              }}
                            >
                              {item.size || 'FreeSize'}
                            </span>
                          )}

                          <div className="cart-qty-stepper">
                            <button
                              type="button"
                              onClick={() =>
                                item.quantity > 1
                                  ? updateCartItem(item.costumeId, item.size, {
                                      quantity: item.quantity - 1,
                                    })
                                  : removeFromCart(item.costumeId, item.size)
                              }
                            >
                              -
                            </button>
                            <span>{item.quantity}</span>
                            <button
                              type="button"
                              disabled={item.quantity >= maxQty}
                              onClick={() =>
                                updateCartItem(item.costumeId, item.size, {
                                  quantity: item.quantity + 1,
                                })
                              }
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="cart-page-item-subtotals">
                          <div>
                            Thuê {rentalDays} ngày: <strong>{formatPrice(itemRentalTotal)} đ</strong>
                          </div>
                          <div style={{ fontSize: '12px', color: '#059669' }}>
                            Cọc: {formatPrice(itemDepositTotal)} đ
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cột Phải: Form Thông Tin Đặt Thuê Gộp Đơn */}
          <form className="cart-card-panel" onSubmit={handleCheckout}>
            <div className="booking-header" style={{ marginBottom: '16px' }}>
              <h2 className="booking-title" style={{ fontSize: '18px' }}>
                <span>📋</span> Thông Tin Đặt Thuê Chung
              </h2>
              <p className="booking-sub">
                Áp dụng chung lịch thuê & địa chỉ giao nhận cho {selectedItems.length} mẫu đã chọn.
              </p>
            </div>

            {!isLoggedIn && (
              <div
                style={{
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  marginBottom: '16px',
                  fontSize: '13px',
                  color: '#1e3a8a',
                }}
              >
                <strong>🔑 Bạn chưa đăng nhập!</strong> Đăng nhập để lưu giỏ thuê vào tài khoản và xác nhận đơn đặt thuê.
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                  <Link
                    href="/login"
                    style={{
                      background: '#2563eb',
                      color: '#fff',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      textDecoration: 'none',
                      fontWeight: 700,
                      fontSize: '12.5px',
                    }}
                  >
                    Đăng Nhập Ngay
                  </Link>
                  <Link
                    href="/register"
                    style={{
                      background: '#ffffff',
                      border: '1px solid #93c5fd',
                      color: '#1e40af',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      textDecoration: 'none',
                      fontWeight: 700,
                      fontSize: '12.5px',
                    }}
                  >
                    Đăng Ký
                  </Link>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                style={{
                  background: '#fef2f2',
                  color: '#b91c1c',
                  border: '1px solid #fecaca',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  marginBottom: '14px',
                  fontWeight: 600,
                }}
              >
                ⚠️ {errorMsg}
              </div>
            )}

            <div className="booking-section-title" style={{ marginTop: 0 }}>
              <span>📅</span> Thời Gian Thuê ({rentalDays} ngày)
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

            <div className="booking-section-title">
              <span>👤</span> Thông Tin Người Nhận
            </div>
            <div className="booking-dates-grid">
              <div className="booking-field-group">
                <label className="booking-field-label">
                  Họ và tên <span style={{ color: '#ef4444' }}>*</span>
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
                  placeholder="Số điện thoại..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="booking-methods-grid">
              <label className={`booking-method-card ${receiveMethod === 'DELIVERY' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="cartReceiveMethod"
                  checked={receiveMethod === 'DELIVERY'}
                  onChange={() => setReceiveMethod('DELIVERY')}
                />
                <div>
                  <div className="booking-method-title">🚚 Giao tận nơi</div>
                  <div className="booking-method-desc">Ship theo địa chỉ</div>
                </div>
              </label>
              <label className={`booking-method-card ${receiveMethod === 'STORE' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="cartReceiveMethod"
                  checked={receiveMethod === 'STORE'}
                  onChange={() => setReceiveMethod('STORE')}
                />
                <div>
                  <div className="booking-method-title">🏪 Lấy tại shop</div>
                  <div className="booking-method-desc">Showroom TP.HCM</div>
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
                  placeholder="Số nhà, tên đường, phường/xã..."
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="booking-section-title">
              <span>💳</span> Thanh Toán
            </div>
            <div className="booking-methods-grid">
              <label className={`booking-method-card ${paymentMethod === 'CASH' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="cartPaymentMethod"
                  checked={paymentMethod === 'CASH'}
                  onChange={() => setPaymentMethod('CASH')}
                />
                <div>
                  <div className="booking-method-title">💵 Tiền mặt</div>
                  <div className="booking-method-desc">Khi nhận trang phục</div>
                </div>
              </label>
              <label className={`booking-method-card ${paymentMethod === 'BANKING' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="cartPaymentMethod"
                  checked={paymentMethod === 'BANKING'}
                  onChange={() => setPaymentMethod('BANKING')}
                />
                <div>
                  <div className="booking-method-title">🏦 Chuyển khoản</div>
                  <div className="booking-method-desc">Sacombank online</div>
                </div>
              </label>
            </div>

            <div className="booking-field-group" style={{ marginBottom: '12px' }}>
              <label className="booking-field-label">Ghi Chú Đơn Hàng</label>
              <input
                type="text"
                className="booking-input"
                placeholder="Ghi chú chiều cao, cân nặng, giờ nhận đồ..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="booking-pricing-box">
              <div className="booking-pricing-row">
                <span>Số lượng đã chọn:</span>
                <strong>{pricing.totalQty} bộ ({selectedItems.length} mẫu)</strong>
              </div>
              <div className="booking-pricing-row">
                <span>Tổng tiền thuê ({rentalDays} ngày):</span>
                <strong>{formatPrice(pricing.totalRental)} đ</strong>
              </div>
              <div className="booking-pricing-row">
                <span>Tổng tiền cọc (hoàn lại 100%):</span>
                <strong style={{ color: '#059669' }}>{formatPrice(pricing.totalDeposit)} đ</strong>
              </div>
              <div className="booking-pricing-total">
                <span>Tổng Thanh Toán Dự Kiến:</span>
                <span>{formatPrice(pricing.totalPayment)} đ</span>
              </div>
            </div>

            <button
              type="submit"
              className="booking-submit-btn"
              disabled={submitting || selectedItems.length === 0}
            >
              {submitting
                ? '⏳ Đang Tạo Đơn Thuê...'
                : `✨ Xác Nhận Đặt Thuê (${pricing.totalQty} bộ)`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
