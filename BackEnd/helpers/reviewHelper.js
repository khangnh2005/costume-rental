const mongoose = require('mongoose');
const Review = require('../models/client/review.model');
const Costume = require('../models/admin/costume.model');

/**
 * Tính lại điểm đánh giá trung bình và tổng số lượt đánh giá cho một trang phục
 */
async function recalculateCostumeRating(costumeId) {
  if (!costumeId || !mongoose.Types.ObjectId.isValid(costumeId)) {
    return { averageRating: 0, ratingCount: 0 };
  }

  const objId = new mongoose.Types.ObjectId(costumeId);
  const stats = await Review.aggregate([
    { $match: { costumeId: objId, deleted: false } },
    {
      $group: {
        _id: '$costumeId',
        averageRating: { $avg: '$rating' },
        ratingCount: { $sum: 1 },
      },
    },
  ]);

  const averageRating =
    stats.length > 0 ? Math.round(stats[0].averageRating * 10) / 10 : 0;
  const ratingCount = stats.length > 0 ? stats[0].ratingCount : 0;

  await Costume.findByIdAndUpdate(objId, {
    averageRating,
    ratingCount,
  });

  return { averageRating, ratingCount };
}

module.exports = {
  recalculateCostumeRating,
};
