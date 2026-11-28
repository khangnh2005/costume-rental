'use client';
import { useState, useEffect } from 'react';
import StarRating, { getRatingLabel } from './StarRating';
import { submitReview } from '@/app/lib/api';
import { getOptimizedImageUrl } from '@/app/lib/imageOptimizer';

export default function ReviewModal({
  isOpen,
  onClose,
  orderId,
  item,
  token,
  onSubmitted,
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setRating(5);
      setComment('');
      setError('');
    }
  }, [isOpen, item?.costumeId, orderId]);

  if (!isOpen || !item) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      setError('Vui lòng đăng nhập để gửi đánh giá.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await submitReview(
        {
          costumeId: item.costumeId,
          orderId,
          rating,
          comment,
        },
        token
      );
      if (res && res.success) {
        onSubmitted && onSubmitted(res.data);
        onClose && onClose();
      } else {
        setError(res?.message || 'Không thể gửi đánh giá.');
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Có lỗi xảy ra khi gửi đánh giá.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '480px',
          padding: '24px',
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)',
          position: 'relative',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          style={{
            position: 'absolute',
            top: '14px',
            right: '14px',
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
            cursor: 'pointer',
            fontWeight: 700,
            color: '#475569',
          }}
        >
          ✕
        </button>

        <h3 style={{ margin: '0 0 6px 0', fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
          ⭐ Đánh Giá Trang Phục
        </h3>
        <p style={{ margin: '0 0 18px 0', fontSize: '13.5px', color: '#64748b' }}>
          Chia sẻ trải nghiệm của bạn sau khi hoàn trả trang phục.
        </p>

        {/* Thông tin sản phẩm */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '12px',
            backgroundColor: '#f8fafc',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            marginBottom: '18px',
          }}
        >
          {item.image ? (
            <img
              src={getOptimizedImageUrl(item.image, { width: 120 })}
              alt={item.title}
              style={{ width: '54px', height: '54px', borderRadius: '8px', objectFit: 'cover' }}
            />
          ) : (
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '8px',
                background: '#e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
              }}
            >
              👘
            </div>
          )}
          <div>
            <div style={{ fontWeight: 700, fontSize: '14.5px', color: '#0f172a' }}>
              {item.title}
            </div>
            <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
              Size: <strong>{item.size || 'FreeSize'}</strong> · SL: <strong>{item.quantity || 1}</strong>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Chọn số sao */}
          <div style={{ marginBottom: '16px', textAlign: 'center' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
              Chất lượng sản phẩm:
            </div>
            <StarRating value={rating} onChange={setRating} size={32} />
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#d97706', marginTop: '6px' }}>
              {rating}/5 sao — {getRatingLabel(rating)}
            </div>
          </div>

          {/* Nhận xét */}
          <div style={{ marginBottom: '16px' }}>
            <label
              style={{
                display: 'block',
                fontSize: '13.5px',
                fontWeight: 700,
                color: '#334155',
                marginBottom: '6px',
              }}
            >
              Nhận xét của bạn
            </label>
            <textarea
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chất liệu vải, form dáng, độ sạch sẽ và dịch vụ của tiệm như thế nào?"
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                fontSize: '14px',
                fontFamily: 'inherit',
                resize: 'vertical',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {error && (
            <div
              style={{
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#b91c1c',
                padding: '10px 12px',
                borderRadius: '8px',
                fontSize: '13px',
                marginBottom: '14px',
              }}
            >
              ⚠️ {error}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 18px',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              style={{
                padding: '10px 22px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                color: '#ffffff',
                fontWeight: 700,
                cursor: submitting ? 'not-allowed' : 'pointer',
                opacity: submitting ? 0.7 : 1,
              }}
            >
              {submitting ? 'Đang gửi...' : 'Gửi Đánh Giá'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
