const mongoose = require('mongoose');

const slipSchema = new mongoose.Schema(
  {
    slipCode: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    slipType: {
      type: String,
      enum: ['RENTAL', 'RETURN'],
      required: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RentalOrder',
      required: true,
    },
    orderCode: {
      type: String,
      required: true,
      trim: true,
    },
    relatedRentalSlipCode: {
      type: String,
      default: '',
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
        },
        title: { type: String, required: true },
        size: { type: String, default: 'FreeSize' },
        quantity: { type: Number, default: 1, min: 1 },
        image: { type: String, default: '' },
        dailyPrice: { type: Number, default: 0 },
        depositPrice: { type: Number, default: 0 },
        subtotalRental: { type: Number, default: 0 },
        subtotalDeposit: { type: Number, default: 0 },
      },
    ],
    pricing: {
      totalRental: { type: Number, default: 0 },
      totalDeposit: { type: Number, default: 0 },
      penaltyFee: { type: Number, default: 0 },
      refundDeposit: { type: Number, default: 0 },
      totalPayment: { type: Number, default: 0 },
    },
    paymentMethod: {
      type: String,
      default: 'CASH',
    },
    isOnTime: {
      type: Boolean,
      default: null,
    },
    returnCondition: {
      type: String,
      default: '',
    },
    notes: {
      type: String,
      default: '',
    },
    issuedBy: {
      type: String,
      default: 'Hệ thống HK Outfit',
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    deleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

slipSchema.index({ orderId: 1, slipType: 1 });
slipSchema.index({ userId: 1, createdAt: -1 });
slipSchema.index({ slipType: 1, createdAt: -1 });

const RentalSlip =
  mongoose.models.RentalSlip ||
  mongoose.model('RentalSlip', slipSchema, 'rental_slips');

module.exports = RentalSlip;
