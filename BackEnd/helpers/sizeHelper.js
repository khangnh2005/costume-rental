const Size = require('../models/admin/size.model');
const cache = require('./cache');

/**
 * Lấy bảng ánh xạ Size (sizeId -> title) từ cache
 */
async function getSizeMap() {
  const sizes = await cache.getOrSet(
    'all_sizes_flat',
    () => Size.find({ deleted: false }).lean(),
    10 * 60 * 1000
  );

  const sizeMap = {};
  sizes.forEach((s) => {
    sizeMap[s._id.toString()] = s.title;
  });

  return sizeMap;
}

/**
 * Chuẩn hóa danh sách sizes của trang phục kèm title hiển thị
 */
function populateCostumeSizes(costumeSizes = [], sizeMap = {}) {
  return (costumeSizes || []).map((s) => {
    const sId = s.sizeId ? s.sizeId.toString() : '';
    return {
      sizeId: sId,
      title: sizeMap[sId] || sId,
      quantity: Number(s.quantity) || 0,
    };
  });
}

/**
 * Tìm size tương ứng trên document Costume bằng sizeId hoặc tên size (title)
 */
function resolveCostumeSizeEntry(costume, requestedSize, requestedSizeId, sizeMap = {}) {
  const sizes = costume?.sizes || [];
  if (sizes.length === 0) {
    return {
      hasSizes: false,
      targetSize: null,
      sizeId: '',
      sizeTitle: (requestedSize || '').trim() || 'FreeSize',
    };
  }

  const reqSizeId = (requestedSizeId || '').toString().trim();
  const reqSizeTitle = (requestedSize || '').toString().trim().toLowerCase();

  let targetSize = null;

  if (reqSizeId) {
    targetSize = sizes.find((s) => (s.sizeId || '').toString() === reqSizeId);
  }

  if (!targetSize && reqSizeTitle) {
    targetSize = sizes.find((s) => {
      const sId = (s.sizeId || '').toString();
      const resolvedTitle = (sizeMap[sId] || sId).toLowerCase();
      return sId.toLowerCase() === reqSizeTitle || resolvedTitle === reqSizeTitle;
    });
  }

  if (!targetSize && !reqSizeId && !reqSizeTitle) {
    targetSize = sizes.find((s) => Number(s.quantity) > 0) || sizes[0];
  }

  if (!targetSize) {
    return {
      hasSizes: true,
      targetSize: null,
      sizeId: reqSizeId,
      sizeTitle: (requestedSize || '').trim() || 'FreeSize',
    };
  }

  const resolvedId = (targetSize.sizeId || '').toString();
  return {
    hasSizes: true,
    targetSize,
    sizeId: resolvedId,
    sizeTitle: sizeMap[resolvedId] || resolvedId || 'FreeSize',
  };
}

module.exports = {
  getSizeMap,
  populateCostumeSizes,
  resolveCostumeSizeEntry,
};
