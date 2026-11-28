'use client';
import { useState } from 'react';
import Link from 'next/link';
import BookingModal from './BookingModal';
import { useCart } from '@/app/context/CartContext';
import { getOptimizedImageUrl } from '@/app/lib/imageOptimizer';

export default function CostumeDetailModal({ costume, onClose }) {
  const { addToCart } = useCart();
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState(() => {
    if (!costume?.sizes || costume.sizes.length === 0) return 'FreeSize';
    const available = costume.sizes.find((s) => Number(s.quantity) > 0) || costume.sizes[0];
    return available.title || available.sizeId;
  });
  const [cartQty, setCartQty] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);

  if (!costume) return null;

  const {
    _id,
    slug,
    title = '',
    images = [],
    categoryName = '',
    color = '',
    sizes = [],
    dailyRentalPrice = 0,
    quantity = 0,
    status = 'active',
    description = '',
  } = costume;

  const formatPrice = (val) => {
    return new Intl.NumberFormat('vi-VN').format(val || 0);
  };

  const currentImage = images && images.length > 0 ? images[activeImageIdx] : null;

  return (
    <div className="client-modal-overlay" onClick={onClose}>
      <div
        className="client-modal-container"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          className="client-modal-close"
          onClick={onClose}
          aria-label="Đóng"
        >
          ✕
        </button>

        {/* Modal Body */}
        <div className="modal-quick-view-body">
          {/* Left Column: Gallery */}
          <div>
            <div className="modal-gallery-main">
              {currentImage ? (
                <img
                  src={getOptimizedImageUrl(currentImage, { width: 700 })}
                  alt={title}
                  decoding="async"
                />
              ) : (
                <div className="card-no-image">📷 Chưa có hình ảnh</div>
              )}
            </div>

            {images && images.length > 1 && (
              <div className="modal-gallery-thumbs">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`modal-thumb-btn ${idx === activeImageIdx ? 'active' : ''}`}
                    onClick={() => setActiveImageIdx(idx)}
                  >
                    <img
                      src={getOptimizedImageUrl(img, { width: 120 })}
                      alt={`${title} ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Info */}
          <div className="modal-info-col">
            {costume.categorySlug ? (
              <Link
                href={`/${costume.categorySlug}`}
                onClick={onClose}
                style={{
                  fontSize: '13px',
                  color: '#2563eb',
                  fontWeight: '700',
                  marginBottom: '4px',
                  textDecoration: 'none',
                  display: 'inline-block',
                }}
              >
                📁 {categoryName}
              </Link>
            ) : (
              <span style={{ fontSize: '13px', color: '#2563eb', fontWeight: '700', marginBottom: '4px' }}>
                {categoryName}
              </span>
            )}
            <h2 className="modal-costume-title">{title}</h2>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '14px' }}>
              {status === 'active' && quantity > 0 ? (
                <span className="client-badge-stock client-badge-in-stock">
                  ● Đang có sẵn ({quantity} bộ)
                </span>
              ) : (
                <span className="client-badge-stock client-badge-out-stock">
                  ● Hết hàng tạm thời
                </span>
              )}
              {color && (
                <span style={{ fontSize: '13px', color: '#475569' }}>
                  Màu: <strong>{color}</strong>
                </span>
              )}
            </div>

            {/* Price Box */}
            <div className="modal-price-row">
              <span style={{ fontSize: '13px', color: '#64748b' }}>Giá thuê ngày:</span>
              <span className="modal-price-val">{formatPrice(dailyRentalPrice)} đ</span>
              <span style={{ fontSize: '12px', color: '#64748b' }}>/ bộ / 24h</span>
            </div>

            {/* Description */}
            <div style={{ fontSize: '14px', color: '#475569', lineHeight: '1.6', marginBottom: '16px' }}>
              {description ? (
                <p>{description}</p>
              ) : (
                <p>
                  Trang phục thiết kế cao cấp, đường may tỉ mỉ, chất liệu thoáng mát và tôn dáng.
                  Đã được giặt hấp thơm tho, sẵn sàng cho bạn diện trong ngày sự kiện.
                </p>
              )}
            </div>

            {/* Sizes Table & Picker */}
            {sizes && sizes.length > 0 && (
              <div style={{ marginBottom: '16px' }}>
                <strong style={{ fontSize: '13px', color: '#1e293b', display: 'block', marginBottom: '8px' }}>
                  Chọn Size & Kiểm tra tồn kho:
                </strong>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  {sizes.map((s, idx) => {
                    const sTitle = s.title || s.sizeId;
                    const isAvailable = Number(s.quantity) > 0;
                    const isSelected = selectedSize === sTitle;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => setSelectedSize(sTitle)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          border: isSelected ? '2px solid #2563eb' : '1px solid #cbd5e1',
                          background: isSelected ? '#eff6ff' : isAvailable ? '#ffffff' : '#f1f5f9',
                          color: isSelected ? '#1e40af' : isAvailable ? '#1e293b' : '#94a3b8',
                          fontWeight: 700,
                          fontSize: '12.5px',
                          cursor: isAvailable ? 'pointer' : 'not-allowed',
                          textDecoration: isAvailable ? 'none' : 'line-through',
                        }}
                      >
                        Size {sTitle} ({isAvailable ? s.quantity : 'Hết hàng'})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity selector */}
            {status === 'active' && quantity > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '18px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Số lượng:</span>
                <div className="cart-qty-stepper">
                  <button
                    type="button"
                    onClick={() => setCartQty((q) => Math.max(1, q - 1))}
                  >
                    -
                  </button>
                  <span>{cartQty}</span>
                  <button
                    type="button"
                    onClick={() => setCartQty((q) => Math.min(quantity, q + 1))}
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            {/* Actions */}
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: 'auto' }}>
              <button
                type="button"
                disabled={status !== 'active' || quantity <= 0 || addingToCart}
                style={{
                  textAlign: 'center',
                  flex: 1.2,
                  padding: '12px',
                  border: '1.5px solid #2563eb',
                  cursor: status === 'active' && quantity > 0 ? 'pointer' : 'not-allowed',
                  backgroundColor: '#eff6ff',
                  color: '#1e40af',
                  fontWeight: '800',
                  borderRadius: '8px',
                  opacity: status === 'active' && quantity > 0 ? 1 : 0.5,
                }}
                onClick={async () => {
                  setAddingToCart(true);
                  const matched = sizes.find(
                    (s) => (s.title || s.sizeId) === selectedSize
                  );
                  await addToCart(costume, {
                    size: selectedSize,
                    sizeId: matched?.sizeId || '',
                    quantity: cartQty,
                  });
                  setAddingToCart(false);
                }}
              >
                {addingToCart ? '⏳ Đang thêm...' : '🛍️ Thêm Vào Giỏ'}
              </button>
              <button
                type="button"
                className="btn-card-rent"
                style={{
                  textAlign: 'center',
                  flex: 1.1,
                  justifyContent: 'center',
                  padding: '12px',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: '#1e40af',
                  color: '#ffffff',
                  fontWeight: '700',
                  borderRadius: '8px',
                }}
                onClick={() => setIsBookingOpen(true)}
              >
                ⚡ Thuê Ngay
              </button>
              <Link
                href={`/costumes/${slug || _id}`}
                className="client-btn-login"
                style={{ textAlign: 'center', flex: 0.9, padding: '12px' }}
                onClick={onClose}
              >
                Chi Tiết 🔍
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Booking Modal */}
      <BookingModal
        costume={costume}
        selectedSize={selectedSize}
        initialDays={1}
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
      />
    </div>
  );
}
