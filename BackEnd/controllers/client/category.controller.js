const mongoose = require('mongoose');
const Category = require('../../models/admin/category.model');
const tree = require('../../helpers/createTree');
const cache = require('../../helpers/cache');

// Helper lấy danh mục phân cấp từ Cache bộ nhớ
const getCategoryData = async () => {
  return cache.getOrSet('client_category_tree', async () => {
    const categories = await Category.find({ deleted: false }).sort({ createdAt: 1 }).lean();
    const categoryTree = tree.createTree(categories);
    return {
      tree: categoryTree,
      list: categories,
    };
  }, 10 * 60 * 1000); // Cache 10 phút
};

// [GET] /client/categories
module.exports.index = async (req, res) => {
  try {
    const { tree: categoryTree, list } = await getCategoryData();

    return res.status(200).json({
      success: true,
      data: categoryTree,
      list: list,
    });
  } catch (error) {
    console.error('Lỗi lấy danh mục client:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// [GET] /client/categories/:slug
module.exports.detail = async (req, res) => {
  try {
    const { slug } = req.params;
    const { list } = await getCategoryData();

    let category = list.find((c) => c.slug === slug);
    if (!category && mongoose.Types.ObjectId.isValid(slug)) {
      category = list.find((c) => c._id.toString() === slug);
    }

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy danh mục yêu cầu',
      });
    }

    // Lấy chuỗi danh mục cha (breadcrumbs) từ bộ nhớ đệm (0ms thay vì nhiều query DB)
    const breadcrumbs = [];
    let currentParentId = category.parentId;
    while (currentParentId) {
      const parent = list.find((c) => c._id.toString() === currentParentId.toString());
      if (parent) {
        breadcrumbs.unshift({
          id: parent._id.toString(),
          name: parent.name,
          slug: parent.slug,
        });
        currentParentId = parent.parentId;
      } else {
        break;
      }
    }

    // Lấy các danh mục con trực tiếp từ bộ nhớ đệm
    const subCategories = list
      .filter((c) => c.parentId && c.parentId.toString() === category._id.toString())
      .map((c) => ({
        _id: c._id,
        name: c.name,
        slug: c.slug,
        description: c.description,
      }));

    return res.status(200).json({
      success: true,
      data: {
        ...category,
        breadcrumbs,
        subCategories,
      },
    });
  } catch (error) {
    console.error('Lỗi lấy chi tiết danh mục client:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
