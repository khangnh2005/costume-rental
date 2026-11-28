const mongoose = require('mongoose');

const rentalOrderSchema = new mongoose.Schema(
  {
    orderCode: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customerSnapshot: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      shippingAddress: { type: String, default: '' },
    },
    rentalPeriod: {
      startDate: { type: Date, required: true },
      endDate: { type: Date, required: true },
      actualReturnDate: { type: Date, default: null },
      rentalDays: { type: Number, default: 1 },
    },
    items: [
      {
        costumeId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Costume',
          required: true,
        },
        title: { type: String, required: true },
        size: { type: String, default: 'FreeSize' },
        sizeId: { type: String, default: '' },
        quantity: { type: Number, default: 1, min: 1 },
        image: { type: String, default: '' },
        dailyPrice: { type: Number, required: true, min: 0 },
        depositPrice: { type: Number, default: 0, min: 0 },
        subtotalRental: { type: Number, required: true, min: 0 },
        subtotalDeposit: { type: Number, default: 0, min: 0 },
      },
    ],
    pricing: {
      totalRental: { type: Number, required: true, min: 0 },
      totalDeposit: { type: Number, required: true, min: 0 },
      penaltyFee: { type: Number, default: 0, min: 0 },
      refundDeposit: { type: Number, default: 0, min: 0 },
      totalPayment: { type: Number, required: true, min: 0 },
    },
    payments: [
      {
        type: {
          type: String,
          enum: ['DEPOSIT', 'RENTAL', 'DEPOSIT_AND_RENTAL', 'REFUND', 'PENALTY'],
          default: 'DEPOSIT_AND_RENTAL',
        },
        amount: { type: Number, required: true },
        method: {
          type: String,
          enum: ['CASH', 'VNPAY', 'MOMO', 'BANKING'],
          default: 'CASH',
        },
        status: {
          type: String,
          enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'],
          default: 'PAID',
        },
        transactionCode: { type: String, default: '' },
        expiresAt: { type: Date, default: null },
        paidAt: { type: Date, default: Date.now },
      },
    ],
    orderStatus: {
      type: String,
      enum: [
        'PENDING',    // Chờ xác nhận
        'CONFIRMED',  // Đã xác nhận / Đã cọc
        'SHIPPING',   // Đang giao đồ
        'RENTING',    // Đang thuê (khách đang giữ đồ)
        'CHECKING',   // Đã trả đồ, shop đang kiểm tra tình trạng
        'COMPLETED',  // Hoàn tất (đã hoàn cọc / xong đơn)
        'CANCELLED',  // Đã hủy
      ],
      default: 'PENDING',
    },
    notes: {
      type: String,
      default: '',
    },
    deleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

rentalOrderSchema.index({ userId: 1, createdAt: -1 });
rentalOrderSchema.index({ orderStatus: 1 });

const RentalOrder = mongoose.models.RentalOrder || mongoose.model('RentalOrder', rentalOrderSchema, 'rental_orders');

module.exports = RentalOrder;
