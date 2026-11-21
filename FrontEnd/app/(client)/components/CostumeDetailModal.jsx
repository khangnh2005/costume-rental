'use client';
import { useState } from 'react';
import Link from 'next/link';
import BookingModal from './BookingModal';
import { getOptimizedImageUrl } from '@/app/lib/imageOptimizer';

export default function CostumeDetailModal({ costume, onClose }) {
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

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [isBookingOpen, setIsBookingOpen] = useState(false);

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

            {/* Sizes Table */}
            {sizes && sizes.length > 0 && (
              <div style={{ marginBottom: '18px' }}>
                <strong style={{ fontSize: '13px', color: '#1e293b' }}>
                  Kích thước hiện có tại cửa hàng:
                </strong>
                <table className="modal-sizes-table">
                  <thead>
                    <tr>
                      <th>Size</th>
                      <th>Số lượng còn</th>
                      <th>Tình trạng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sizes.map((s, idx) => (
                      <tr key={idx}>
                        <td><strong>{s.title || s.sizeId}</strong></td>
                        <td>{s.quantity} bộ</td>
                        <td>
                          {s.quantity > 0 ? (
                            <span style={{ color: '#059669', fontWeight: '600' }}>Sẵn sàng</span>
                          ) : (
                            <span style={{ color: '#dc2626' }}>Hết</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Actions */}
            <div style={{ display: 'flex', gap: '10px', marginTop: 'auto' }}>
              <button
                type="button"
                className="btn-card-rent"
                style={{
                  textAlign: 'center',
                  flex: 1.2,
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
                ⚡ Đặt Thuê Ngay
              </button>
              <Link
                href={`/costumes/${slug || _id}`}
                className="client-btn-login"
                style={{ textAlign: 'center', flex: 1, padding: '12px' }}
                onClick={onClose}
              >
                Chi Tiết Đầy Đủ 🔍
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Booking Modal */}
      <BookingModal
        costume={costume}
        selectedSize={sizes && sizes[0] ? (sizes[0].title || sizes[0].sizeId) : ''}
        initialDays={1}
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
      />
    </div>
  );
}
