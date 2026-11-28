import axios from 'axios';

// Cổng mặc định của Backend
export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// In-memory cache lưu danh mục ở Client để không tải lại khi chuyển trang
let cachedCategories = null;
let categoryFetchPromise = null;

/**
 * Gọi GET API chuẩn hóa
 */
export async function apiGet(path, headers = {}) {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await axios.get(url, { headers });
  return res.data;
}

/**
 * Gọi POST API chuẩn hóa
 */
export async function apiPost(path, body, headers = {}) {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await axios.post(url, body, { headers });
  return res.data;
}

/**
 * Gọi PUT API chuẩn hóa
 */
export async function apiPut(path, body, headers = {}) {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await axios.put(url, body, { headers });
  return res.data;
}

/**
 * Gọi PATCH API chuẩn hóa
 */
export async function apiPatch(path, body = {}, headers = {}) {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await axios.patch(url, body, { headers });
  return res.data;
}

/**
 * Gọi DELETE API chuẩn hóa
 */
export async function apiDelete(path, headers = {}, data = undefined) {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await axios.delete(url, { headers, data });
  return res.data;
}

/**
 * Lấy danh sách danh mục (có bộ nhớ đệm client, deduplication request)
 * Nếu 2 component cùng gọi đồng thời, chỉ phát ra 1 request duy nhất!
 */
export async function getClientCategories(forceRefresh = false) {
  if (cachedCategories && !forceRefresh) {
    return cachedCategories;
  }

  if (categoryFetchPromise && !forceRefresh) {
    return categoryFetchPromise;
  }

  categoryFetchPromise = (async () => {
    try {
      const data = await apiGet('/client/categories');
      if (data && data.data) {
        cachedCategories = data.data;
        return cachedCategories;
      }
      return [];
    } catch (err) {
      console.error('Lỗi khi nạp danh mục:', err);
      return [];
    } finally {
      categoryFetchPromise = null;
    }
  })();

  return categoryFetchPromise;
}

/**
 * Lấy danh sách trang phục
 */
export async function getClientCostumes(queryString = '') {
  const path = queryString ? `/client/costumes?${queryString}` : '/client/costumes';
  const data = await apiGet(path);
  return data && data.data ? data.data : [];
}

/**
 * Lấy chi tiết trang phục
 */
export async function getClientCostumeDetail(idOrSlug) {
  return await apiGet(`/client/costumes/detail/${idOrSlug}`);
}

/**
 * Lấy chi tiết danh mục
 */
export async function getClientCategoryDetail(slug) {
  return await apiGet(`/client/categories/${slug}`);
}

/**
 * Lấy đánh giá của 1 trang phục
 */
export async function getCostumeReviews(costumeId) {
  return await apiGet(`/client/reviews/costume/${costumeId}`);
}

/**
 * Lấy danh sách trang phục & đánh giá nổi bật (Top đánh giá)
 */
export async function getTopReviews(limitCostumes = 4, limitReviews = 6) {
  return await apiGet(
    `/client/reviews/top?limitCostumes=${limitCostumes}&limitReviews=${limitReviews}`
  );
}

/**
 * Lấy danh sách đánh giá của người dùng hiện tại
 */
export async function getMyReviews(token) {
  return await apiGet('/client/reviews/my-reviews', {
    Authorization: `Bearer ${token}`,
  });
}

/**
 * Gửi đánh giá 1-5 sao cho trang phục sau khi nhận phiếu trả
 */
export async function submitReview(payload, token) {
  return await apiPost('/client/reviews', payload, {
    Authorization: `Bearer ${token}`,
  });
}
