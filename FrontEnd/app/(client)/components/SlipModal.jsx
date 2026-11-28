'use client';
import { useState } from 'react';
import '@/app/css/slip.css';
import StarRating from './StarRating';
import ReviewModal from './ReviewModal';

const formatPrice = (val) => new Intl.NumberFormat('vi-VN').format(Number(val) || 0);
const formatDate = (val) => {
  if (!val) return '—';
  return new Date(val).toLocaleDateString('vi-VN');
};
const formatDateTime = (val) => {
  if (!val) return '—';
  return new Date(val).toLocaleString('vi-VN');
};

const PAYMENT_METHOD_LABELS = {
  CASH: 'Tiền mặt',
  VNPAY: 'VNPAY',
  MOMO: 'MoMo',
  BANKING: 'Chuyển khoản ngân hàng',
};

export default function SlipModal({
  slip,
  onClose,
  token = null,
  myReviews = [],
  onReviewSubmitted = null,
}) {
  const [reviewItem, setReviewItem] = useState(null);

  if (!slip) return null;

  const isReturn = slip.slipType === 'RETURN';

  const getItemReview = (costumeId) => {
    if (!costumeId) return null;
    return myReviews.find(
      (r) =>
        String(r.orderId) === String(slip.orderId) &&
        String(r.costumeId) === String(costumeId)
    );
  };

  return (
    <div className="slip-modal-overlay" onClick={onClose}>
      <div className="slip-modal-container" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="slip-modal-close"
          onClick={onClose}
          aria-label="Đóng"
        >
          ✕
        </button>

        {/* Header phiếu */}
        <div className={`slip-header ${isReturn ? 'slip-header-return' : 'slip-header-rental'}`}>
          <div className="slip-brand-row">
            <div>
              <div className="slip-brand-name">HK OUTFIT VIỆT NAM</div>
              <div className="slip-brand-sub">Trang Phục Biểu Diễn & Sự Kiện</div>
            </div>
            <span className={`slip-type-badge ${isReturn ? 'return' : 'rental'}`}>
              {isReturn ? '✅ PHIẾU TRẢ TRANG PHỤC' : '📄 PHIẾU THUÊ TRANG PHỤC'}
            </span>
          </div>

          <div className="slip-code-row">
            <div>
              <span className="slip-meta-label">Mã phiếu:</span>{' '}
              <strong className="slip-code-val">{slip.slipCode}</strong>
            </div>
            <div>
              <span className="slip-meta-label">Mã đơn thuê:</span>{' '}
              <strong>{slip.orderCode}</strong>
            </div>
            <div>
              <span className="slip-meta-label">Ngày lập:</span>{' '}
              <span>{formatDateTime(slip.issuedAt || slip.createdAt)}</span>
            </div>
          </div>

          {isReturn && (
            <div className="slip-return-status-row">
              <span className={`slip-ontime-badge ${slip.isOnTime ? 'ontime' : 'late'}`}>
                {slip.isOnTime ? '✓ Trả đúng hạn' : '⚠ Trả quá hạn'}
              </span>
              {slip.relatedRentalSlipCode && (
                <span className="slip-related-code">
                  Theo phiếu thuê: <strong>{slip.relatedRentalSlipCode}</strong>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Thông tin khách hàng & thời gian */}
        <div className="slip-info-grid">
          <div className="slip-info-card">
            <div className="slip-section-title">👤 Thông tin khách hàng</div>
            <div className="slip-kv">
              <span>Họ tên:</span>
              <strong>{slip.customerSnapshot?.fullName}</strong>
            </div>
            <div className="slip-kv">
              <span>Số điện thoại:</span>
              <strong>{slip.customerSnapshot?.phone}</strong>
            </div>
            <div className="slip-kv">
              <span>Địa chỉ giao/nhận:</span>
              <span>{slip.customerSnapshot?.shippingAddress || 'Nhận tại cửa hàng'}</span>
            </div>
          </div>

          <div className="slip-info-card">
            <div className="slip-section-title">📅 Thời gian thuê & trả</div>
            <div className="slip-kv">
              <span>Ngày nhận đồ:</span>
              <strong>{formatDate(slip.rentalPeriod?.startDate)}</strong>
            </div>
            <div className="slip-kv">
              <span>Hạn trả đồ:</span>
              <strong>{formatDate(slip.rentalPeriod?.endDate)}</strong>
            </div>
            <div className="slip-kv">
              <span>Số ngày thuê:</span>
              <strong>{slip.rentalPeriod?.rentalDays || 1} ngày</strong>
            </div>
            {isReturn && (
              <div className="slip-kv">
                <span>Ngày trả thực tế:</span>
                <strong style={{ color: slip.isOnTime ? '#15803d' : '#b91c1c' }}>
                  {formatDate(slip.rentalPeriod?.actualReturnDate)}
                </strong>
              </div>
            )}
          </div>
        </div>

        {/* Bảng trang phục */}
        <div className="slip-table-wrap">
          <table className="slip-table">
            <thead>
              <tr>
                <th>Trang phục</th>
                <th style={{ textAlign: 'center' }}>Size</th>
                <th style={{ textAlign: 'center' }}>SL</th>
                <th style={{ textAlign: 'right' }}>Giá/ngày</th>
                <th style={{ textAlign: 'right' }}>Cọc/bộ</th>
                <th style={{ textAlign: 'right' }}>Thành tiền thuê</th>
              </tr>
            </thead>
            <tbody>
              {(slip.items || []).map((item, idx) => (
                <tr key={idx}>
                  <td><strong>{item.title}</strong></td>
                  <td style={{ textAlign: 'center' }}>{item.size || 'FreeSize'}</td>
                  <td style={{ textAlign: 'center' }}>{item.quantity}</td>
                  <td style={{ textAlign: 'right' }}>{formatPrice(item.dailyPrice)} đ</td>
                  <td style={{ textAlign: 'right' }}>{formatPrice(item.depositPrice)} đ</td>
                  <td style={{ textAlign: 'right', fontWeight: 700 }}>
                    {formatPrice(item.subtotalRental)} đ
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Tổng kết tài chính */}
        <div className="slip-finance-box">
          <div className="slip-finance-row">
            <span>Tổng tiền thuê ({slip.rentalPeriod?.rentalDays || 1} ngày):</span>
            <strong>{formatPrice(slip.pricing?.totalRental)} đ</strong>
          </div>
          <div className="slip-finance-row">
            <span>Tổng tiền cọc thế chân:</span>
            <strong>{formatPrice(slip.pricing?.totalDeposit)} đ</strong>
          </div>
          <div className="slip-finance-row">
            <span>Phương thức thanh toán:</span>
            <span>{PAYMENT_METHOD_LABELS[slip.paymentMethod] || slip.paymentMethod}</span>
          </div>

          {isReturn ? (
            <>
              <div className="slip-finance-row">
                <span>Phí phạt phát sinh:</span>
                <strong style={{ color: '#dc2626' }}>
                  {formatPrice(slip.pricing?.penaltyFee)} đ
                </strong>
              </div>
              <div className="slip-finance-row slip-finance-highlight-return">
                <span>Tiền cọc hoàn lại cho khách:</span>
                <strong>{formatPrice(slip.pricing?.refundDeposit)} đ</strong>
              </div>
              {slip.returnCondition && (
                <div className="slip-condition-note">
                  <strong>Tình trạng kiểm tra:</strong> {slip.returnCondition}
                </div>
              )}
            </>
          ) : (
            <div className="slip-finance-row slip-finance-highlight-rental">
              <span>Tổng thanh toán (Thuê + Cọc):</span>
              <strong>{formatPrice(slip.pricing?.totalPayment)} đ</strong>
            </div>
          )}

          {slip.notes && (
            <div className="slip-condition-note">
              <strong>Ghi chú:</strong> {slip.notes}
            </div>
          )}
        </div>

        {/* Đánh giá sản phẩm sau khi nhận phiếu trả */}
        {isReturn && token && (slip.items || []).length > 0 && (
          <div
            style={{
              margin: '0 24px 16px',
              padding: '14px 16px',
              backgroundColor: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '12px',
            }}
          >
            <div
              style={{
                fontWeight: 800,
                fontSize: '14px',
                color: '#92400e',
                marginBottom: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>⭐</span> Đánh giá sản phẩm đã thuê (1 - 5 sao)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(slip.items || []).map((item, idx) => {
                const existing = getItemReview(item.costumeId);
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      backgroundColor: '#ffffff',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #fef3c7',
                    }}
                  >
                    <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#0f172a' }}>
                      {item.title}{' '}
                      <span style={{ color: '#64748b', fontWeight: 400 }}>
                        (Size {item.size || 'FreeSize'})
                      </span>
                    </div>
                    {existing ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        <StarRating value={existing.rating} readOnly size={15} />
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#15803d' }}>
                          ✓ Đã đánh giá
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReviewItem(item)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          border: 'none',
                          background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                          color: '#ffffff',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        ⭐ Đánh giá ngay
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="slip-modal-footer">
          <span className="slip-issued-by">Người lập: {slip.issuedBy || 'Hệ thống HK Outfit'}</span>
          <div className="slip-footer-actions">
            <button
              type="button"
              className="slip-btn-print"
              onClick={() => window.print()}
            >
              🖨️ In phiếu
            </button>
            <button type="button" className="slip-btn-close" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
      </div>

      <ReviewModal
        isOpen={!!reviewItem}
        onClose={() => setReviewItem(null)}
        orderId={slip.orderId}
        item={reviewItem}
        token={token}
        onSubmitted={(newReview) => {
          onReviewSubmitted && onReviewSubmitted(newReview);
        }}
      />
    </div>
  );
}
