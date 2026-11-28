const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['RENTAL_SLIP', 'RETURN_SLIP', 'ORDER_UPDATE', 'PAYMENT_SUCCESS', 'SYSTEM'],
      default: 'SYSTEM',
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RentalOrder',
      default: null,
    },
    orderCode: {
      type: String,
      default: '',
    },
    slipId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RentalSlip',
      default: null,
    },
    slipCode: {
      type: String,
      default: '',
    },
    slipType: {
      type: String,
      enum: ['RENTAL', 'RETURN', ''],
      default: '',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    deleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, isRead: 1 });

const Notification =
  mongoose.models.Notification ||
  mongoose.model('Notification', notificationSchema, 'notifications');

module.exports = Notification;
