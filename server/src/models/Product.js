import mongoose from 'mongoose';
import { PRODUCT_CATEGORIES } from '../config/constants.js';

const variantSchema = new mongoose.Schema(
  {
    sku: { type: String, trim: true, maxlength: 60 },
    size: { type: String, trim: true, maxlength: 40 },
    variant: { type: String, trim: true, maxlength: 60 },
    stock: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Variant stock must be a whole number.',
      },
    },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: [true, 'Product name is required.'],
      trim: true,
      minlength: [2, 'Product name must be at least 2 characters.'],
      maxlength: [150, 'Product name must be at most 150 characters.'],
    },
    description: {
      type: String,
      required: [true, 'Product description is required.'],
      trim: true,
      maxlength: [2000, 'Description must be at most 2000 characters.'],
    },
    category: {
      type: String,
      required: true,
      enum: PRODUCT_CATEGORIES,
    },
    pricePaise: {
      type: Number,
      required: [true, 'Price in paise is required.'],
      min: [0, 'Price cannot be negative.'],
      validate: {
        validator: Number.isInteger,
        message: 'pricePaise must be an integer (INR paise).',
      },
    },
    currency: {
      type: String,
      default: 'INR',
      enum: ['INR'],
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    inventory: {
      type: Number,
      required: true,
      min: [0, 'Inventory cannot be negative.'],
      validate: {
        validator: Number.isInteger,
        message: 'Inventory must be a whole number.',
      },
    },
    variants: {
      type: [variantSchema],
      default: [],
    },
    returnPolicy: {
      windowDays: {
        type: Number,
        default: 7,
        min: [7, 'Return window cannot be shorter than 7 days.'],
        validate: {
          validator: Number.isInteger,
          message: 'windowDays must be a whole number.',
        },
      },
      allowsExchange: { type: Boolean, default: true },
      allowsTroubleshooting: { type: Boolean, default: true },
      notes: { type: String, trim: true, maxlength: 400, default: '' },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    archivedAt: {
      type: Date,
      default: null,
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

productSchema.index({ sellerId: 1, isActive: 1, createdAt: -1 });
productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ name: 'text', description: 'text' });

export const Product = mongoose.model('Product', productSchema);
