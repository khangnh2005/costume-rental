const Costume = require('../../models/admin/costume.model');
const Size = require('../../models/admin/size.model');
const Category = require('../../models/admin/category.model');
const cache = require('../../helpers/cache');

// Helper lấy danh mục và size từ Cache bộ nhớ (tránh query Atlas lặp lại nhiều lần)
const getCachedCategories = () =>
  cache.getOrSet('all_categories_flat', () => Category.find({ deleted: false }).lean(), 10 * 60 * 1000);

const getCachedSizes = () =>
  cache.getOrSet('all_sizes_flat', () => Size.find({ deleted: false }).lean(), 10 * 60 * 1000);

// Helper đệ quy lấy toàn bộ ID của các danh mục con cháu
const getAllDescendantCategoryIds = (allCategories, rootId) => {
  const ids = [];
  const traverse = (parentId) => {
    allCategories.forEach((cat) => {
      if (cat.parentId && cat.parentId.toString() === parentId.toString()) {
        const cId = cat._id.toString();
        ids.push(cId);
        traverse(cId);
      }
    });
  };
  traverse(rootId);
  return ids;
};

// [GET] /client/costumes
module.exports.index = async (req, res) => {
  try {
    const { search, category, minPrice, maxPrice, size, sort } = req.query;

    const find = {
      deleted: false,
      status: { $in: ['active', 'out_of_stock'] },
    };

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      find.$or = [
        { title: regex },
        { color: regex },
        { description: regex },
      ];
    }

    // Đọc nhanh từ cache (0ms) thay vì gọi MongoDB Atlas
    const categories = await getCachedCategories();

    // Hỗ trợ lọc theo danh mục bằng slug hoặc _id, bao gồm cả danh mục con cháu
    if (category && category !== 'all') {
      const targetCat = categories.find(
        (c) => c.slug === category || c._id.toString() === category
      );
      if (targetCat) {
        const descendantIds = getAllDescendantCategoryIds(categories, targetCat._id);
        const targetIds = [targetCat._id.toString(), ...descendantIds];
        find.categoryId = { $in: targetIds };
      } else {
        find.categoryId = category;
      }
    }

    if (minPrice || maxPrice) {
      find.dailyRentalPrice = {};
      if (minPrice) find.dailyRentalPrice.$gte = Number(minPrice);
      if (maxPrice) find.dailyRentalPrice.$lte = Number(maxPrice);
    }

    let sortObj = { createdAt: -1 };
    if (sort === 'price-asc') sortObj = { dailyRentalPrice: 1 };
    else if (sort === 'price-desc') sortObj = { dailyRentalPrice: -1 };
    else if (sort === 'name-asc') sortObj = { title: 1 };
    else if (sort === 'name-desc') sortObj = { title: -1 };

    // Dùng .lean() tăng tốc truy vấn gấp 3-5 lần và giảm tiêu tốn RAM
    const [costumes, sizes] = await Promise.all([
      Costume.find(find).sort(sortObj).lean(),
      getCachedSizes(),
    ]);

    const sizeMap = {};
    sizes.forEach((s) => {
      sizeMap[s._id.toString()] = s.title;
    });

    const categoryMap = {};
    const categorySlugMap = {};
    categories.forEach((c) => {
      categoryMap[c._id.toString()] = c.name;
      categorySlugMap[c._id.toString()] = c.slug;
    });

    let data = costumes.map((item) => {
      const catId = item.categoryId ? item.categoryId.toString() : '';

      item.categoryName = categoryMap[catId] || 'Chưa phân loại';
      item.categorySlug = categorySlugMap[catId] || '';
      item.sizes = (item.sizes || []).map((s) => {
        const sId = s.sizeId ? s.sizeId.toString() : '';
        return {
          sizeId: sId,
          title: sizeMap[sId] || sId,
          quantity: s.quantity,
        };
      });
      return item;
    });

    // Lọc theo size nếu có yêu cầu
    if (size && size !== 'all') {
      data = data.filter((c) =>
        (c.sizes || []).some(
          (s) => s.title.toLowerCase() === size.toLowerCase() && s.quantity > 0
        )
      );
    }

    res.json({
      success: true,
      total: data.length,
      data: data,
    });
  } catch (error) {
    console.error('Lỗi lấy danh sách trang phục client:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// [GET] /client/costumes/detail/:id or /client/costumes/:id
module.exports.detail = async (req, res) => {
  try {
    const id = req.params.id || req.params.slugCostume;
    let costume = null;

    if (id && id.match(/^[0-9a-fA-F]{24}$/)) {
      costume = await Costume.findOne({ _id: id, deleted: false }).lean();
    }
    if (!costume && id) {
      costume = await Costume.findOne({ slug: id, deleted: false }).lean();
    }

    if (!costume) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy trang phục yêu cầu',
      });
    }

    const [sizes, categories] = await Promise.all([
      getCachedSizes(),
      getCachedCategories(),
    ]);

    const sizeMap = {};
    sizes.forEach((s) => {
      sizeMap[s._id.toString()] = s.title;
    });

    const category = categories.find(
      (c) => c._id.toString() === (costume.categoryId || '').toString()
    );

    costume.categoryName = category ? category.name : 'Chưa phân loại';
    costume.categorySlug = category ? category.slug : '';
    costume.sizes = (costume.sizes || []).map((s) => {
      const sId = s.sizeId ? s.sizeId.toString() : '';
      return {
        sizeId: sId,
        title: sizeMap[sId] || sId,
        quantity: s.quantity,
      };
    });

    // Lấy thêm gợi ý trang phục liên quan cùng danh mục
    let relatedCostumes = [];
    if (costume.categoryId) {
      const related = await Costume.find({
        categoryId: costume.categoryId,
        _id: { $ne: costume._id },
        deleted: false,
        status: 'active',
      })
        .limit(4)
        .lean();

      relatedCostumes = related.map((item) => {
        item.categoryName = category ? category.name : '';
        item.categorySlug = category ? category.slug : '';
        return item;
      });
    }

    res.json({
      success: true,
      data: costume,
      related: relatedCostumes,
    });
  } catch (error) {
    console.error('Lỗi lấy chi tiết trang phục client:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
