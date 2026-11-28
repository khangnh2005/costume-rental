const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema(
  {
    costumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Costume',
      required: true,
    },
    size: {
      type: String,
      default: 'FreeSize',
      trim: true,
    },
    sizeId: {
      type: String,
      default: '',
      trim: true,
    },
    quantity: {
      type: Number,
      default: 1,
      min: 1,
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const rentalCartSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

rentalCartSchema.index({ userId: 1 });

const RentalCart =
  mongoose.models.RentalCart ||
  mongoose.model('RentalCart', rentalCartSchema, 'rental_carts');

module.exports = RentalCart;
