'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '@/app/context/CartContext';
import { getOptimizedImageUrl } from '@/app/lib/imageOptimizer';

export default function CartDrawer() {
  const router = useRouter();
  const {
    cartItems,
    cartCount,
    summary,
    isCartOpen,
    toast,
    openCart,
    closeCart,
    dismissToast,
    updateCartItem,
    removeFromCart,
    clearCart,
  } = useCart();

  const formatPrice = (val) => new Intl.NumberFormat('vi-VN').format(val || 0);

  return (
    <>
      {/* Global Toast Notification */}
      {toast && (
        <div className="cart-toast-container" role="status" aria-live="polite">
          <div
            className={`cart-toast-box ${
              toast.type === 'error' ? 'error' : toast.type === 'info' ? 'info' : 'success'
            }`}
          >
            <span>
              {toast.type === 'error' ? '⚠️' : toast.type === 'info' ? 'ℹ️' : '✅'} {toast.message}
            </span>
            <div className="cart-toast-actions">
              {toast.type !== 'error' && (
                <button
                  type="button"
                  className="cart-toast-view-btn"
                  onClick={() => {
                    dismissToast();
                    openCart();
                  }}
                >
                  Xem giỏ
                </button>
              )}
              <button
                type="button"
                className="cart-toast-close"
                onClick={dismissToast}
                aria-label="Đóng thông báo"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Cart Drawer */}
      {isCartOpen && (
        <div className="cart-drawer-overlay" onClick={closeCart}>
          <aside
            className="cart-drawer-panel"
            onClick={(e) => e.stopPropagation()}
            aria-label="Giỏ thuê trang phục"
          >
            <div className="cart-drawer-header">
              <h2 className="cart-drawer-title">
                <span>🛍️</span> Giỏ Thuê Trang Phục
                <span className="cart-drawer-count-pill">{cartCount} bộ</span>
              </h2>
              <button
                type="button"
                className="cart-drawer-close"
                onClick={closeCart}
                aria-label="Đóng giỏ thuê"
              >
                ✕
              </button>
            </div>

            <div className="cart-drawer-body">
              {cartItems.length === 0 ? (
                <div className="cart-drawer-empty">
                  <div style={{ fontSize: '46px', marginBottom: '12px' }}>👘</div>
                  <h3 style={{ margin: '0 0 8px 0', color: '#0f172a', fontSize: '17px' }}>
                    Giỏ thuê của bạn đang trống
                  </h3>
                  <p style={{ fontSize: '13.5px', lineHeight: '1.5', marginBottom: '18px' }}>
                    Hãy thêm nhiều mẫu trang phục yêu thích vào giỏ để đặt thuê cùng lúc trong một đơn hàng!
                  </p>
                  <Link
                    href="/costumes"
                    className="cart-drawer-checkout-btn"
                    onClick={closeCart}
                  >
                    Khám Phá Trang Phục
                  </Link>
                </div>
              ) : (
                cartItems.map((item) => {
                  const hasSizes = Array.isArray(item.sizes) && item.sizes.length > 0;
                  const maxQty = Number(item.availableQuantity) || 99;

                  return (
                    <div
                      key={`${item.costumeId}-${item.size}`}
                      className="cart-drawer-item"
                    >
                      {item.image ? (
                        <img
                          src={getOptimizedImageUrl(item.image, { width: 160 })}
                          alt={item.title}
                          className="cart-drawer-thumb"
                          loading="lazy"
                        />
                      ) : (
                        <div
                          className="cart-drawer-thumb"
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

                      <div className="cart-drawer-item-info">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                          <Link
                            href={`/costumes/${item.slug || item.costumeId}`}
                            className="cart-drawer-item-title"
                            onClick={closeCart}
                          >
                            {item.title}
                          </Link>
                          <button
                            type="button"
                            className="cart-remove-btn"
                            title="Xóa khỏi giỏ"
                            onClick={() => removeFromCart(item.costumeId, item.size)}
                          >
                            🗑️
                          </button>
                        </div>

                        <div className="cart-drawer-item-price">
                          {formatPrice(item.dailyRentalPrice)} đ/ngày
                          <span style={{ color: '#059669', fontWeight: 600, fontSize: '12px', marginLeft: '8px' }}>
                            (Cọc {formatPrice(item.depositPrice)} đ)
                          </span>
                        </div>

                        <div className="cart-drawer-item-controls">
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
                                    Size {sTitle} ({s.quantity})
                                  </option>
                                );
                              })}
                            </select>
                          ) : (
                            <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>
                              Size: {item.size || 'FreeSize'}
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
                              aria-label="Giảm số lượng"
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
                              aria-label="Tăng số lượng"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {cartItems.length > 0 && (
              <div className="cart-drawer-footer">
                <div className="cart-summary-row">
                  <span>Tổng số lượng:</span>
                  <strong>{summary.totalQuantity} bộ ({summary.totalItems} mẫu)</strong>
                </div>
                <div className="cart-summary-row">
                  <span>Tiền thuê tạm tính (1 ngày):</span>
                  <strong style={{ color: '#dc2626' }}>
                    {formatPrice(summary.estimatedDailyRental)} đ
                  </strong>
                </div>
                <div className="cart-summary-row">
                  <span>Tiền cọc dự kiến (hoàn lại):</span>
                  <strong style={{ color: '#059669' }}>
                    {formatPrice(summary.estimatedDeposit)} đ
                  </strong>
                </div>

                <button
                  type="button"
                  className="cart-drawer-checkout-btn"
                  onClick={() => {
                    closeCart();
                    router.push('/cart');
                  }}
                >
                  <span>⚡</span> Tiến Hành Đặt Thuê ({summary.totalQuantity} bộ)
                </button>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px' }}>
                  <button
                    type="button"
                    onClick={closeCart}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#2563eb',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ← Tiếp tục chọn đồ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Bạn muốn xóa toàn bộ trang phục trong giỏ thuê?')) {
                        clearCart();
                      }
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#ef4444',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Xóa tất cả
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
