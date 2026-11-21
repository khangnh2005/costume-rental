// Helper quản lý bộ nhớ đệm (In-memory Cache) cho dữ liệu ít thay đổi (Categories, Sizes)
// Giúp giảm thiểu tối đa các truy vấn lặp lại đến MongoDB Atlas qua internet

const cacheStore = new Map();

/**
 * Lấy dữ liệu từ cache hoặc nạp mới từ DB nếu chưa có / đã hết hạn
 * @param {string} key Khóa cache
 * @param {Function} fetcher Hàm bất đồng bộ để lấy dữ liệu từ DB
 * @param {number} ttlMs Thời gian sống (mặc định 5 phút = 300,000ms)
 */
async function getOrSet(key, fetcher, ttlMs = 5 * 60 * 1000) {
  const cached = cacheStore.get(key);
  const now = Date.now();

  if (cached && cached.expiry > now) {
    return cached.data;
  }

  const freshData = await fetcher();
  cacheStore.set(key, {
    data: freshData,
    expiry: now + ttlMs,
  });

  return freshData;
}

/**
 * Xóa cache theo key hoặc xóa tiền tố
 * @param {string} key Hoặc prefix
 */
function invalidate(key) {
  if (cacheStore.has(key)) {
    cacheStore.delete(key);
  } else {
    for (const k of cacheStore.keys()) {
      if (k.startsWith(key)) {
        cacheStore.delete(k);
      }
    }
  }
}

/**
 * Xóa toàn bộ cache
 */
function clearAll() {
  cacheStore.clear();
}

module.exports = {
  getOrSet,
  invalidate,
  clearAll,
};
