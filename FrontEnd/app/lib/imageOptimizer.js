/**
 * Tối ưu hóa đường dẫn hình ảnh Cloudinary
 * Tự động chuyển đổi định dạng sang WebP / AVIF hiện đại nhất,
 * nén dung lượng tự động (q_auto), và thu nhỏ kích thước (w_...)
 * giúp tải ảnh nhanh gấp 10-20 lần, tiết kiệm RAM trình duyệt.
 *
 * @param {string} url URL ảnh gốc (từ Cloudinary hoặc nguồn khác)
 * @param {object} options Tùy chọn resize { width: 500, quality: 'auto', crop: 'limit' }
 * @returns {string} URL ảnh đã được tối ưu
 */
export function getOptimizedImageUrl(url, options = {}) {
  if (!url || typeof url !== 'string') return '';

  const { width = 500, quality = 'auto', crop = 'limit' } = options;

  // Nếu là ảnh từ Cloudinary
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    // Nếu URL đã được gán tham số chuyển đổi trước đó thì không gán đè
    if (url.includes('/upload/f_auto') || url.includes('/upload/w_')) {
      return url;
    }

    const transformParams = `f_auto,q_${quality},w_${width},c_${crop}`;
    return url.replace('/upload/', `/upload/${transformParams}/`);
  }

  return url;
}
