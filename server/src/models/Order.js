import mongoose from 'mongoose';
import { ORDER_STATUSES, PRODUCT_CATEGORIES } from '../config/constants.js';

const orderItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  productNameSnapshot: {
    type: String,
    required: true,
    trim: true,
  },
  categorySnapshot: {
    type: String,
    enum: PRODUCT_CATEGORIES,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity must be at least 1.'],
    validate: {
      validator: Number.isInteger,
      message: 'Quantity must be a whole number.',
    },
  },
  size: { type: String, trim: true, default: '' },
  variant: { type: String, trim: true, default: '' },
  unitPricePaise: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'unitPricePaise must be an integer (INR paise).',
    },
  },
});

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      trim: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // One seller per order (per AGENTS.md)
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one item.',
      },
    },
    totalPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'totalPaise must be an integer (INR paise).',
      },
    },
    currency: {
      type: String,
      default: 'INR',
      enum: ['INR'],
    },
    orderDate: {
      type: Date,
      default: Date.now,
      required: true,
    },
    // null means the standard 7-day return window has NOT started
    deliveredAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'PLACED',
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

orderSchema.index({ orderNumber: 1 }, { unique: true });
orderSchema.index({ buyerId: 1, orderDate: -1 });
orderSchema.index({ sellerId: 1, orderDate: -1 });
orderSchema.index({ 'items._id': 1 });

export const Order = mongoose.model('Order', orderSchema);
