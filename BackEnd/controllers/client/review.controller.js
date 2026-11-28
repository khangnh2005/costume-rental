const mongoose = require('mongoose');
const Review = require('../../models/client/review.model');
const RentalSlip = require('../../models/client/slip.model');
const Costume = require('../../models/admin/costume.model');
const Category = require('../../models/admin/category.model');
const cache = require('../../helpers/cache');
const { getSizeMap, populateCostumeSizes } = require('../../helpers/sizeHelper');
const { recalculateCostumeRating } = require('../../helpers/reviewHelper');

// [POST] /client/reviews
module.exports.createReview = async (req, res) => {
  try {
    const userId = req.user._id;
    const { costumeId, orderId, rating, comment = '', images = [] } = req.body;

    if (!costumeId || !mongoose.Types.ObjectId.isValid(costumeId)) {
      return res.status(400).json({
        success: false,
        message: 'Mã trang phục không hợp lệ!',
      });
    }

    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Mã đơn thuê không hợp lệ!',
      });
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn mức đánh giá từ 1 đến 5 sao!',
      });
    }

    // Kiểm tra người thuê đã nhận Phiếu Trả cho đơn hàng này chưa
    const returnSlip = await RentalSlip.findOne({
      orderId,
      userId,
      slipType: 'RETURN',
      deleted: false,
    }).lean();

    if (!returnSlip) {
      return res.status(403).json({
        success: false,
        message: 'Bạn chỉ có thể đánh giá sản phẩm sau khi đã nhận phiếu trả trang phục!',
      });
    }

    // Kiểm tra trang phục có nằm trong phiếu trả này không
    const hasCostume = (returnSlip.items || []).some(
      (item) => item.costumeId && item.costumeId.toString() === costumeId.toString()
    );

    if (!hasCostume) {
      return res.status(400).json({
        success: false,
        message: 'Trang phục này không thuộc phiếu trả của đơn thuê!',
      });
    }

    // Kiểm tra đã đánh giá sản phẩm này trong đơn này chưa
    const existing = await Review.findOne({
      userId,
      orderId,
      costumeId,
      deleted: false,
    }).lean();

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Bạn đã đánh giá trang phục này cho đơn thuê này rồi!',
      });
    }

    const review = await Review.create({
      costumeId,
      userId,
      orderId,
      rating: numericRating,
      comment: String(comment || '').trim(),
      images: Array.isArray(images) ? images : [],
    });

    const ratingSummary = await recalculateCostumeRating(costumeId);

    const populated = await Review.findById(review._id)
      .populate('userId', 'fullName')
      .lean();

    res.status(201).json({
      success: true,
      message: 'Cảm ơn bạn đã gửi đánh giá trang phục!',
      data: populated,
      ratingSummary,
    });
  } catch (error) {
    console.error('Lỗi tạo đánh giá:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi hệ thống khi gửi đánh giá: ' + error.message,
    });
  }
};

// [GET] /client/reviews/my-reviews
module.exports.getMyReviews = async (req, res) => {
  try {
    const userId = req.user._id;
    const reviews = await Review.find({ userId, deleted: false })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data: reviews,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi lấy danh sách đánh giá của bạn: ' + error.message,
    });
  }
};

// [GET] /client/reviews/costume/:costumeId
module.exports.getCostumeReviews = async (req, res) => {
  try {
    const { costumeId } = req.params;
    if (!costumeId || !mongoose.Types.ObjectId.isValid(costumeId)) {
      return res.status(400).json({
        success: false,
        message: 'Mã trang phục không hợp lệ!',
      });
    }

    const reviews = await Review.find({ costumeId, deleted: false })
      .populate('userId', 'fullName')
      .sort({ createdAt: -1 })
      .lean();

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;

    reviews.forEach((r) => {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
      breakdown[star] += 1;
      sum += star;
    });

    const ratingCount = reviews.length;
    const averageRating =
      ratingCount > 0 ? Math.round((sum / ratingCount) * 10) / 10 : 0;

    res.json({
      success: true,
      data: {
        reviews,
        summary: {
          averageRating,
          ratingCount,
          breakdown,
        },
      },
    });
  } catch (error) {
    console.error('Lỗi lấy đánh giá trang phục:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi lấy đánh giá trang phục: ' + error.message,
    });
  }
};

// [GET] /client/reviews/top
module.exports.getTopReviews = async (req, res) => {
  try {
    const limitCostumes = Math.min(12, Math.max(1, Number(req.query.limitCostumes) || 4));
    const limitReviews = Math.min(12, Math.max(1, Number(req.query.limitReviews) || 6));

    const [topCostumes, featuredReviews, sizeMap, categories] = await Promise.all([
      Costume.find({
        deleted: false,
        status: 'active',
        ratingCount: { $gt: 0 },
      })
        .sort({ averageRating: -1, ratingCount: -1, createdAt: -1 })
        .limit(limitCostumes)
        .lean(),
      Review.find({ deleted: false, rating: { $gte: 4 } })
        .populate('userId', 'fullName')
        .populate('costumeId', 'title slug images dailyRentalPrice averageRating ratingCount')
        .sort({ rating: -1, createdAt: -1 })
        .limit(limitReviews)
        .lean(),
      getSizeMap(),
      cache.getOrSet(
        'all_categories_flat',
        () => Category.find({ deleted: false }).lean(),
        10 * 60 * 1000
      ),
    ]);

    const categoryMap = {};
    const categorySlugMap = {};
    categories.forEach((c) => {
      categoryMap[c._id.toString()] = c.name;
      categorySlugMap[c._id.toString()] = c.slug;
    });

    const formattedTopCostumes = topCostumes.map((item) => {
      const catId = item.categoryId ? item.categoryId.toString() : '';
      return {
        ...item,
        categoryName: categoryMap[catId] || 'Trang phục',
        categorySlug: categorySlugMap[catId] || '',
        sizes: populateCostumeSizes(item.sizes, sizeMap),
      };
    });

    const validReviews = featuredReviews.filter((r) => r.costumeId);

    res.json({
      success: true,
      data: {
        topCostumes: formattedTopCostumes,
        featuredReviews: validReviews,
      },
    });
  } catch (error) {
    console.error('Lỗi lấy top đánh giá:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi lấy dữ liệu top đánh giá: ' + error.message,
    });
  }
};
