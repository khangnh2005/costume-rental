'use client';
import { useState, useEffect, useMemo } from 'react';
import StarRating from './StarRating';
import { getCostumeReviews } from '@/app/lib/api';

export default function CostumeReviewsSection({ costumeId }) {
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState({
    averageRating: 0,
    ratingCount: 0,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [starFilter, setStarFilter] = useState(0); // 0 = Tất cả

  useEffect(() => {
    if (!costumeId) return;
    let isMounted = true;

    const fetchReviews = async () => {
      setLoading(true);
      try {
        const res = await getCostumeReviews(costumeId);
        if (isMounted && res && res.success && res.data) {
          setReviews(res.data.reviews || []);
          if (res.data.summary) {
            setSummary(res.data.summary);
          }
        }
      } catch (err) {
        console.error('Lỗi nạp đánh giá trang phục:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchReviews();
    return () => {
      isMounted = false;
    };
  }, [costumeId]);

  const filteredReviews = useMemo(() => {
    if (!starFilter) return reviews;
    return reviews.filter((r) => Math.round(Number(r.rating) || 0) === starFilter);
  }, [reviews, starFilter]);

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  return (
    <div
      id="costume-reviews"
      style={{
        background: '#ffffff',
        borderRadius: '16px',
        border: '1px solid var(--client-border)',
        padding: '32px',
        boxShadow: 'var(--client-shadow-sm)',
        marginBottom: '50px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '24px',
        }}
      >
        <h3 style={{ fontSize: '20px', fontWeight: 800, margin: 0, color: '#0f172a' }}>
          ⭐ Đánh Giá Từ Khách Hàng ({summary.ratingCount})
        </h3>
        <span style={{ fontSize: '13px', color: '#64748b' }}>
          Đánh giá được xác thực sau khi khách hàng hoàn trả trang phục
        </span>
      </div>

      {/* Tổng quan điểm số & thanh phân bố sao */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(200px, 260px) 1fr',
          gap: '24px',
          padding: '20px',
          backgroundColor: '#fffbeb',
          border: '1px solid #fde68a',
          borderRadius: '14px',
          marginBottom: '24px',
          alignItems: 'center',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '42px', fontWeight: 800, color: '#b45309', lineHeight: 1.1 }}>
            {summary.ratingCount > 0 ? summary.averageRating.toFixed(1) : '0.0'}
            <span style={{ fontSize: '18px', fontWeight: 600, color: '#92400e' }}> / 5</span>
          </div>
          <div style={{ margin: '8px 0 6px' }}>
            <StarRating value={summary.averageRating} readOnly size={22} />
          </div>
          <div style={{ fontSize: '13px', color: '#78350f', fontWeight: 600 }}>
            Dựa trên {summary.ratingCount} lượt đánh giá
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {[5, 4, 3, 2, 1].map((star) => {
            const count = summary.breakdown?.[star] || 0;
            const pct =
              summary.ratingCount > 0
                ? Math.round((count / summary.ratingCount) * 100)
                : 0;
            return (
              <div
                key={star}
                style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px' }}
              >
                <span style={{ width: '48px', fontWeight: 700, color: '#78350f' }}>
                  {star} sao
                </span>
                <div
                  style={{
                    flex: 1,
                    height: '8px',
                    borderRadius: '999px',
                    backgroundColor: '#fef3c7',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      backgroundColor: '#f59e0b',
                      borderRadius: '999px',
                    }}
                  />
                </div>
                <span style={{ width: '44px', textAlign: 'right', color: '#92400e', fontWeight: 600 }}>
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bộ lọc theo số sao */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <button
          type="button"
          onClick={() => setStarFilter(0)}
          style={{
            padding: '7px 14px',
            borderRadius: '999px',
            border: starFilter === 0 ? '1.5px solid #d97706' : '1px solid #e2e8f0',
            backgroundColor: starFilter === 0 ? '#fffbeb' : '#ffffff',
            color: starFilter === 0 ? '#b45309' : '#475569',
            fontWeight: 700,
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          Tất cả ({summary.ratingCount})
        </button>
        {[5, 4, 3, 2, 1].map((star) => {
          const count = summary.breakdown?.[star] || 0;
          const active = starFilter === star;
          return (
            <button
              key={star}
              type="button"
              onClick={() => setStarFilter(star)}
              style={{
                padding: '7px 14px',
                borderRadius: '999px',
                border: active ? '1.5px solid #d97706' : '1px solid #e2e8f0',
                backgroundColor: active ? '#fffbeb' : '#ffffff',
                color: active ? '#b45309' : '#475569',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              {star} ★ ({count})
            </button>
          );
        })}
      </div>

      {/* Danh sách đánh giá */}
      {loading ? (
        <p style={{ color: '#64748b', textAlign: 'center', padding: '24px 0' }}>
          ⏳ Đang tải đánh giá của khách hàng...
        </p>
      ) : filteredReviews.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '36px 20px',
            backgroundColor: '#f8fafc',
            borderRadius: '12px',
            color: '#64748b',
          }}
        >
          <div style={{ fontSize: '32px', marginBottom: '8px' }}>💬</div>
          <p style={{ margin: 0, fontSize: '14.5px' }}>
            {starFilter > 0
              ? `Chưa có đánh giá ${starFilter} sao nào cho trang phục này.`
              : 'Chưa có đánh giá nào cho trang phục này. Hãy là người đầu tiên trải nghiệm và đánh giá nhé!'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {filteredReviews.map((review) => {
            const reviewerName = review.userId?.fullName || 'Khách hàng HK Outfit';
            const initial = reviewerName.trim().charAt(0).toUpperCase() || 'K';
            return (
              <div
                key={review._id}
                style={{
                  padding: '16px 18px',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#f8fafc',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                    marginBottom: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: '15px',
                      }}
                    >
                      {initial}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>
                        {reviewerName}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                        <StarRating value={review.rating} readOnly size={14} />
                        {review.orderId && (
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              color: '#15803d',
                              backgroundColor: '#dcfce7',
                              padding: '2px 8px',
                              borderRadius: '999px',
                            }}
                          >
                            ✓ Đã thuê & trả đồ
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                    {formatDate(review.createdAt)}
                  </span>
                </div>

                {review.comment && (
                  <p
                    style={{
                      margin: '8px 0 0 46px',
                      fontSize: '14px',
                      color: '#334155',
                      lineHeight: 1.6,
                    }}
                  >
                    {review.comment}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
