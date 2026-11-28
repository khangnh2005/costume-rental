require('dotenv').config();
const mongoose = require('mongoose');

const Costume = require('./models/admin/costume.model');
const User = require('./models/client/user.model');
const RentalOrder = require('./models/client/order.model');
const Review = require('./models/client/review.model');
const { recalculateCostumeRating } = require('./helpers/reviewHelper');

const SAMPLE_COMMENTS = [
  {
    rating: 5,
    comment: 'Trang phục cực kỳ đẹp, vải mềm mịn và lên form chuẩn như hình. Tiệm giặt ủi rất thơm tho, đóng gói cẩn thận!',
  },
  {
    rating: 5,
    comment: 'Mặc đi chụp ảnh kỷ yếu ai cũng khen nức nở. Nhân viên tư vấn size rất chuẩn và nhiệt tình.',
  },
  {
    rating: 5,
    comment: 'Chất lượng vượt mong đợi so với giá thuê. Họa tiết thêu sắc nét, không bị sờn chỉ. Sẽ ủng hộ tiệm dài dài!',
  },
  {
    rating: 4,
    comment: 'Đồ đẹp, giao nhận đúng hẹn. Màu sắc bên ngoài tươi hơn ảnh một chút nhưng lên hình vẫn rất sang.',
  },
  {
    rating: 5,
    comment: 'Thuê cho sự kiện công ty rất ưng ý, phụ kiện đi kèm đầy đủ. Thủ tục nhận và trả đồ nhanh gọn.',
  },
  {
    rating: 4,
    comment: 'Vải mặc thoáng mát cả ngày không bị khó chịu. Trừ nhẹ 1 sao vì hôm mình lấy hơi đông khách phải chờ 5 phút.',
  },
  {
    rating: 5,
    comment: 'Quá xuất sắc! Lên sân khấu ánh đèn chiếu vào nhìn rất nổi bật và lộng lẫy.',
  },
  {
    rating: 3,
    comment: 'Trang phục ổn, đúng mô tả, nhưng phần dây buộc hơi dài một chút với mình.',
  },
];

async function seedReviews() {
  console.log('🔄 Đang kết nối tới MongoDB...');
  await mongoose.connect(process.env.MONGODB_URL);
  console.log('✅ Đã kết nối thành công!');

  const [costumes, users, completedOrders] = await Promise.all([
    Costume.find({ deleted: false, status: 'active' }).lean(),
    User.find({ deleted: false }).lean(),
    RentalOrder.find({ deleted: false, orderStatus: 'COMPLETED' }).lean(),
  ]);

  if (costumes.length === 0 || users.length === 0) {
    console.error('❌ Cần có ít nhất 1 trang phục và 1 người dùng để tạo dữ liệu đánh giá mẫu!');
    process.exit(1);
  }

  await Review.deleteMany({});

  const reviewsToInsert = [];
  const targetCostumes = costumes.slice(0, Math.min(8, costumes.length));

  targetCostumes.forEach((costume, cIdx) => {
    // Mỗi trang phục nhận từ 2 đến 4 đánh giá mẫu đa dạng 3-5 sao
    const reviewCountForCostume = 2 + (cIdx % 3);
    for (let i = 0; i < reviewCountForCostume; i++) {
      const user = users[(cIdx + i) % users.length];
      const tpl = SAMPLE_COMMENTS[(cIdx * 2 + i) % SAMPLE_COMMENTS.length];
      const matchedOrder = completedOrders.find(
        (o) =>
          o.userId?.toString() === user._id.toString() &&
          (o.items || []).some((it) => it.costumeId?.toString() === costume._id.toString())
      );

      const daysAgo = (cIdx * 3 + i * 2 + 1);
      const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

      reviewsToInsert.push({
        costumeId: costume._id,
        userId: user._id,
        orderId: matchedOrder ? matchedOrder._id : null,
        rating: tpl.rating,
        comment: tpl.comment,
        images: costume.images && costume.images[0] ? [costume.images[0]] : [],
        createdAt,
        updatedAt: createdAt,
      });
    }
  });

  const created = await Review.insertMany(reviewsToInsert);
  console.log(`✅ Đã tạo ${created.length} đánh giá mẫu trong collection reviews.`);

  // Cập nhật lại averageRating & ratingCount cho tất cả trang phục
  for (const c of costumes) {
    const stats = await recalculateCostumeRating(c._id);
    if (stats.ratingCount > 0) {
      console.log(`  ⭐ ${c.title}: ${stats.averageRating}/5 (${stats.ratingCount} đánh giá)`);
    }
  }

  console.log('🎉 Hoàn tất tạo DB mẫu đánh giá!');
  process.exit(0);
}

seedReviews().catch((err) => {
  console.error('❌ Lỗi khi seed reviews:', err);
  process.exit(1);
});
