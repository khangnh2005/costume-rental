'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import CostumeCard from './CostumeCard';
import StarRating from './StarRating';
import { getTopReviews } from '@/app/lib/api';
import { getOptimizedImageUrl } from '@/app/lib/imageOptimizer';

export default function TopRatedSection({ onQuickView }) {
  const [topCostumes, setTopCostumes] = useState([]);
  const [featuredReviews, setFeaturedReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchTop = async () => {
      try {
        const res = await getTopReviews(4, 3);
        if (isMounted && res && res.success && res.data) {
          setTopCostumes(res.data.topCostumes || []);
          setFeaturedReviews(res.data.featuredReviews || []);
        }
      } catch (err) {
        console.error('Lỗi nạp top đánh giá:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchTop();
    return () => {
      isMounted = false;
    };
  }, []);

  if (loading || (topCostumes.length === 0 && featuredReviews.length === 0)) {
    return null;
  }

  return (
    <section className="client-section">
      <div className="client-section-container">
        {/* Section Header */}
        <div className="client-section-header">
          <div className="client-section-badge" style={{ background: '#fffbeb', color: '#b45309', borderColor: '#fde68a' }}>
            <span>⭐</span> TOP ĐÁNH GIÁ TỪ KHÁCH HÀNG
          </div>
          <h2 className="client-section-title">Trang Phục Được Đánh Giá Cao Nhất</h2>
          <p className="client-section-desc">
            Những mẫu trang phục nhận được điểm đánh giá 4 - 5 sao cao nhất từ khách hàng đã thuê và trải nghiệm thực tế tại HK Outfit.
          </p>
        </div>

        {/* Top Rated Costumes Grid */}
        {topCostumes.length > 0 && (
          <div className="client-featured-grid" style={{ marginBottom: featuredReviews.length > 0 ? '44px' : 0 }}>
            {topCostumes.map((costume) => (
              <CostumeCard
                key={costume._id}
                costume={costume}
                onQuickView={onQuickView}
              />
            ))}
          </div>
        )}

        {/* Featured Customer Reviews */}
        {featuredReviews.length > 0 && (
          <div>
            <h3
              style={{
                fontSize: '18px',
                fontWeight: 800,
                color: '#0f172a',
                margin: '0 0 18px 0',
                textAlign: 'center',
              }}
            >
              💬 Cảm Nhận Nổi Bật Sau Khi Thuê Đồ
            </h3>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '20px',
              }}
            >
              {featuredReviews.map((review) => {
                const reviewerName = review.userId?.fullName || 'Khách hàng';
                const costume = review.costumeId;
                const costumeHref = costume ? `/costumes/${costume.slug || costume._id}` : '/costumes';
                const thumb = costume?.images?.[0];

                return (
                  <div
                    key={review._id}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '16px',
                      padding: '20px',
                      boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '14px',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: '10px',
                        }}
                      >
                        <StarRating value={review.rating} readOnly size={17} />
                        <span
                          style={{
                            fontSize: '11.5px',
                            fontWeight: 700,
                            color: '#15803d',
                            backgroundColor: '#dcfce7',
                            padding: '2px 8px',
                            borderRadius: '999px',
                          }}
                        >
                          ✓ Đã trải nghiệm
                        </span>
                      </div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: '14px',
                          color: '#334155',
                          lineHeight: 1.6,
                          fontStyle: 'italic',
                        }}
                      >
                        “{review.comment || 'Trang phục rất đẹp và vừa vặn!'}”
                      </p>
                    </div>

                    <div
                      style={{
                        borderTop: '1px solid #f1f5f9',
                        paddingTop: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>
                          {reviewerName}
                        </div>
                        {costume && (
                          <Link
                            href={costumeHref}
                            style={{
                              fontSize: '12.5px',
                              color: '#2563eb',
                              textDecoration: 'none',
                              fontWeight: 600,
                            }}
                          >
                            {costume.title} →
                          </Link>
                        )}
                      </div>
                      {thumb && (
                        <Link href={costumeHref} style={{ flexShrink: 0 }}>
                          <img
                            src={getOptimizedImageUrl(thumb, { width: 100 })}
                            alt={costume?.title || 'Trang phục'}
                            loading="lazy"
                            decoding="async"
                            style={{
                              width: '44px',
                              height: '44px',
                              borderRadius: '8px',
                              objectFit: 'cover',
                              border: '1px solid #e2e8f0',
                            }}
                          />
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
