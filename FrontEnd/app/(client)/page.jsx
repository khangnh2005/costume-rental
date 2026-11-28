'use client';
import { useState, useEffect } from 'react';
import '@/app/css/client/home.css';

import HeroBanner from './components/HeroBanner';
import CategorySection from './components/CategorySection';
import FeaturedCostumes from './components/FeaturedCostumes';
import TopRatedSection from './components/TopRatedSection';
import RentalSteps from './components/RentalSteps';
import ServiceHighlights from './components/ServiceHighlights';
import CostumeDetailModal from './components/CostumeDetailModal';
import { getClientCostumes, getClientCategories } from '@/app/lib/api';

export default function ClientHomePage() {
  const [costumes, setCostumes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quickViewCostume, setQuickViewCostume] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const fetchData = async () => {
      try {
        // Tải đồng thời Trang phục & Danh mục (tận dụng cache bộ nhớ cho danh mục)
        const [costumesData, categoriesData] = await Promise.all([
          getClientCostumes(),
          getClientCategories(),
        ]);

        if (isMounted) {
          setCostumes(costumesData || []);
          setCategories(categoriesData || []);
        }
      } catch (err) {
        console.error('Lỗi nạp dữ liệu trang chủ:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div>
      {/* 1. Hero Banner */}
      <HeroBanner totalCostumes={costumes.length} />

      {/* 2. Danh mục nổi bật */}
      <CategorySection categories={categories} />

      {/* 3. Trang phục tiêu biểu & Mới nhất */}
      <FeaturedCostumes
        costumes={costumes}
        categories={categories}
        onQuickView={(costume) => setQuickViewCostume(costume)}
      />

      {/* 3b. Top đánh giá từ khách hàng */}
      <TopRatedSection onQuickView={(costume) => setQuickViewCostume(costume)} />

      {/* 4. Quy trình thuê 4 bước */}
      <RentalSteps />

      {/* 5. Cam kết chất lượng & Kêu gọi hội viên */}
      <ServiceHighlights />

      {/* Quick View Modal */}
      {quickViewCostume && (
        <CostumeDetailModal
          costume={quickViewCostume}
          onClose={() => setQuickViewCostume(null)}
        />
      )}
    </div>
  );
}
