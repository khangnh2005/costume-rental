require('dotenv').config();
const mongoose = require('mongoose');

// Import models
const Costume = require('./models/admin/costume.model');
const Category = require('./models/admin/category.model');
const Size = require('./models/admin/size.model');
const User = require('./models/client/user.model');
const RentalOrder = require('./models/client/order.model');
const Review = require('./models/client/review.model');

async function seedData() {
  console.log('🔄 Đang kết nối tới MongoDB Atlas...');
  await mongoose.connect(process.env.MONGODB_URL);
  console.log('✅ Đã kết nối thành công!');

  const db = mongoose.connection.db;

  // 1. Cập nhật bổ sung depositPrice, material, rating cho các costume hiện có
  console.log('--- 1. Cập nhật thông tin cho các bộ trang phục hiện có ---');
  const costumes = await Costume.find({ deleted: false });
  for (let c of costumes) {
    const defaultDeposit = (c.dailyRentalPrice || 100000) * 2;
    let material = 'Vải Lụa cao cấp';
    if (c.title.includes('Đũi') || c.description.includes('đũi')) material = 'Vải Đũi tơ tằm';
    else if (c.title.includes('Gấm')) material = 'Gấm Cung Đình';
    else if (c.title.includes('Bà Ba')) material = 'Lụa Nam Bộ';
    else if (c.title.includes('Đầm')) material = 'Voan lụa hoa nhí';

    c.depositPrice = c.depositPrice || defaultDeposit;
    c.material = c.material || material;
    c.averageRating = c.averageRating || 5;
    c.ratingCount = c.ratingCount || 10;
    await c.save();
    console.log(`  ✓ Cập nhật: ${c.title} (Thuê: ${c.dailyRentalPrice}đ | Cọc: ${c.depositPrice}đ | Chất liệu: ${c.material})`);
  }

  // 2. Lấy danh sách Users & Costumes để tham chiếu
  const users = await User.find({ deleted: false });
  if (users.length === 0) {
    console.error('❌ Không tìm thấy user nào trong database!');
    process.exit(1);
  }

  const u1 = users[0]; // Nguyen Van Test
  const u2 = users[1] || users[0]; // Khang Nguyen
  const u3 = users[3] || users[0]; // Nguyễn Hoàng Khang

  // Đảm bảo có ít nhất 1 Admin
  const adminUser = users.find(u => u.role === 'admin');
  if (!adminUser) {
    u3.role = 'admin';
    await u3.save();
    console.log(`  ✓ Đã cấp quyền admin cho người dùng: ${u3.fullName} (${u3.email})`);
  }

  const c1 = costumes[0]; // Áo Dài Nam 2 Tà
  const c2 = costumes[1] || costumes[0]; // Áo Dài Nữ Lụa Tráng Gương
  const c3 = costumes[3] || costumes[0]; // Áo Bà Ba Vạt Hò Nam
  const c4 = costumes[7] || costumes[0]; // Áo Dài Nam Cách Tân

  // 3. Xóa dữ liệu mẫu cũ của rental_orders và reviews để seed mới tinh
  console.log('--- 2. Tạo mới dữ liệu mẫu cho Collection: rental_orders ---');
  await RentalOrder.deleteMany({});

  const sampleOrders = [
    {
      orderCode: 'THUE-20261118-001',
      userId: u3._id,
      customerSnapshot: {
        fullName: u3.fullName || 'Nguyễn Hoàng Khang',
        phone: u3.phone || '0987654321',
        shippingAddress: u3.address || '123 Đường Nguyễn Huệ, Quận 1, TP.HCM',
      },
      rentalPeriod: {
        startDate: new Date('2026-11-18T08:00:00.000Z'),
        endDate: new Date('2026-11-20T18:00:00.000Z'),
        actualReturnDate: null,
        rentalDays: 2,
      },
      items: [
        {
          costumeId: c1._id,
          title: c1.title,
          size: 'L',
          quantity: 1,
          image: c1.images && c1.images[0] ? c1.images[0] : '',
          dailyPrice: c1.dailyRentalPrice,
          depositPrice: c1.depositPrice,
          subtotalRental: c1.dailyRentalPrice * 2 * 1, // 400,000
          subtotalDeposit: c1.depositPrice * 1,        // 400,000
        },
        {
          costumeId: c3._id,
          title: c3.title,
          size: 'M',
          quantity: 1,
          image: c3.images && c3.images[0] ? c3.images[0] : '',
          dailyPrice: c3.dailyRentalPrice,
          depositPrice: c3.depositPrice,
          subtotalRental: c3.dailyRentalPrice * 2 * 1, // 180,000
          subtotalDeposit: c3.depositPrice * 1,        // 180,000
        },
      ],
      pricing: {
        totalRental: 580000,
        totalDeposit: 580000,
        penaltyFee: 0,
        refundDeposit: 0,
        totalPayment: 1160000,
      },
      payments: [
        {
          type: 'DEPOSIT_AND_RENTAL',
          amount: 1160000,
          method: 'VNPAY',
          status: 'PAID',
          transactionCode: 'VNP202611181234',
          paidAt: new Date('2026-11-18T08:15:00.000Z'),
        },
      ],
      orderStatus: 'RENTING',
      notes: 'Khách thuê chụp ảnh concept cổ phong ở Chùa Bà, giao trước 9h sáng.',
    },
    {
      orderCode: 'THUE-20261115-002',
      userId: u1._id,
      customerSnapshot: {
        fullName: u1.fullName || 'Nguyen Van Test',
        phone: u1.phone || '0901234567',
        shippingAddress: u1.address || '456 Lê Duẩn, Quận 1, TP.HCM',
      },
      rentalPeriod: {
        startDate: new Date('2026-11-15T09:00:00.000Z'),
        endDate: new Date('2026-11-17T17:00:00.000Z'),
        actualReturnDate: new Date('2026-11-17T16:30:00.000Z'),
        rentalDays: 2,
      },
      items: [
        {
          costumeId: c2._id,
          title: c2.title,
          size: 'M',
          quantity: 1,
          image: c2.images && c2.images[0] ? c2.images[0] : '',
          dailyPrice: c2.dailyRentalPrice,
          depositPrice: c2.depositPrice,
          subtotalRental: c2.dailyRentalPrice * 2 * 1, // 340,000
          subtotalDeposit: c2.depositPrice * 1,        // 340,000
        },
      ],
      pricing: {
        totalRental: 340000,
        totalDeposit: 340000,
        penaltyFee: 0,
        refundDeposit: 340000, // Hoàn 100% cọc vì đồ nguyên vẹn
        totalPayment: 680000,
      },
      payments: [
        {
          type: 'DEPOSIT_AND_RENTAL',
          amount: 680000,
          method: 'BANKING',
          status: 'PAID',
          transactionCode: 'MBB20261115888',
          paidAt: new Date('2026-11-15T09:10:00.000Z'),
        },
        {
          type: 'REFUND',
          amount: 340000,
          method: 'BANKING',
          status: 'PAID',
          transactionCode: 'REF20261117999',
          paidAt: new Date('2026-11-17T17:00:00.000Z'),
        },
      ],
      orderStatus: 'COMPLETED',
      notes: 'Khách đã trả đồ sạch đẹp, đã chuyển khoản hoàn cọc 340.000đ.',
    },
    {
      orderCode: 'THUE-20261119-003',
      userId: u2._id,
      customerSnapshot: {
        fullName: u2.fullName || 'Khang Nguyen',
        phone: u2.phone || '0912345678',
        shippingAddress: u2.address || '789 CMT8, Quận 3, TP.HCM',
      },
      rentalPeriod: {
        startDate: new Date('2026-11-19T08:00:00.000Z'),
        endDate: new Date('2026-11-20T18:00:00.000Z'),
        actualReturnDate: null,
        rentalDays: 1,
      },
      items: [
        {
          costumeId: c4._id,
          title: c4.title,
          size: 'XL',
          quantity: 1,
          image: c4.images && c4.images[0] ? c4.images[0] : '',
          dailyPrice: c4.dailyRentalPrice,
          depositPrice: c4.depositPrice,
          subtotalRental: c4.dailyRentalPrice * 1,
          subtotalDeposit: c4.depositPrice * 1,
        },
      ],
      pricing: {
        totalRental: c4.dailyRentalPrice,
        totalDeposit: c4.depositPrice,
        penaltyFee: 0,
        refundDeposit: 0,
        totalPayment: c4.dailyRentalPrice + c4.depositPrice,
      },
      payments: [
        {
          type: 'DEPOSIT_AND_RENTAL',
          amount: c4.dailyRentalPrice + c4.depositPrice,
          method: 'CASH',
          status: 'PENDING',
          transactionCode: '',
          paidAt: new Date('2026-11-18T10:00:00.000Z'),
        },
      ],
      orderStatus: 'PENDING',
      notes: 'Khách đặt online chọn trả tiền mặt khi nhận đồ.',
    },
  ];

  const createdOrders = await RentalOrder.insertMany(sampleOrders);
  console.log(`  ✓ Đã tạo thành công ${createdOrders.length} đơn thuê mẫu:`);
  createdOrders.forEach(o => {
    console.log(`    - [${o.orderCode}] ${o.customerSnapshot.fullName} | Trạng thái: ${o.orderStatus} | Tổng tiền: ${o.pricing.totalPayment.toLocaleString()}đ | Số món: ${o.items.length}`);
  });

  // 4. Tạo dữ liệu mẫu cho Collection: reviews
  console.log('--- 3. Tạo mới dữ liệu mẫu cho Collection: reviews ---');
  await Review.deleteMany({});

  const sampleReviews = [
    {
      costumeId: c1._id,
      userId: u3._id,
      orderId: createdOrders[0]._id,
      rating: 5,
      comment: 'Áo dài chất vải đũi lụa cực kỳ mát và nhẹ, dáng đứng thư sinh chuẩn nét cổ phong. Tiệm hỗ trợ đổi size rất nhiệt tình!',
      images: [
        c1.images && c1.images[0] ? c1.images[0] : '',
      ],
    },
    {
      costumeId: c2._id,
      userId: u1._id,
      orderId: createdOrders[1]._id,
      rating: 5,
      comment: 'Vải lụa bóng tráng gương lên hình lung linh, đường may tinh xảo. Đồ được giặt ủi thơm tho và đóng gói rất cẩn thận.',
      images: [
        c2.images && c2.images[0] ? c2.images[0] : '',
      ],
    },
    {
      costumeId: c4._id,
      userId: u2._id,
      orderId: null,
      rating: 5,
      comment: 'Họa tiết thêu chữ Thọ nổi bật sang trọng, mặc đi tiệc cưới họ hàng ai cũng khen đẹp.',
      images: [
        c4.images && c4.images[0] ? c4.images[0] : '',
      ],
    },
    {
      costumeId: c3._id,
      userId: u3._id,
      orderId: createdOrders[0]._id,
      rating: 5,
      comment: 'Áo bà ba mặc vừa vặn, màu sắc mộc mạc đúng chất miền Tây sông nước.',
      images: [
        c3.images && c3.images[0] ? c3.images[0] : '',
      ],
    },
  ];

  const createdReviews = await Review.insertMany(sampleReviews);
  console.log(`  ✓ Đã tạo thành công ${createdReviews.length} đánh giá mẫu:`);
  createdReviews.forEach(r => {
    console.log(`    - ⭐ ${r.rating} Sao: "${r.comment.substring(0, 45)}..."`);
  });

  console.log('\n🎉 TOÀN BỘ COLLECTIONS & DỮ LIỆU MẪU ĐÃ ĐƯỢC TẠO HOÀN TẤT TRÊN ATLAS!');
  process.exit(0);
}

seedData().catch(err => {
  console.error('Lỗi khi seed data:', err);
  process.exit(1);
});
