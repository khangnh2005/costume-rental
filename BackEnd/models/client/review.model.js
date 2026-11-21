const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    costumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Costume',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RentalOrder',
      default: null,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true,
      default: 5,
    },
    comment: {
      type: String,
      default: '',
      trim: true,
    },
    images: {
      type: [String],
      default: [],
    },
    deleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

reviewSchema.index({ costumeId: 1, createdAt: -1 });
reviewSchema.index({ userId: 1 });

const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema, 'reviews');

module.exports = Review;
