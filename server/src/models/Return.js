import mongoose from 'mongoose';
import {
  ALLOWED_IMAGE_MIMES,
  MAX_RETURN_IMAGES,
  REPORTED_CONDITIONS,
  RETURN_REASONS,
  RETURN_STATUSES,
  RETURN_WINDOW_TIMEZONE,
  SAFETY_FLAGS,
} from '../config/constants.js';

const returnImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, required: true, trim: true },
    mimeType: { type: String, enum: ALLOWED_IMAGE_MIMES, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const returnSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    orderItemId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'quantity must be a whole number.',
      },
    },
    unitPricePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'unitPricePaise must be an integer (INR paise).',
      },
    },
    reason: {
      type: String,
      required: true,
      enum: RETURN_REASONS,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    answers: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    safetyFlags: {
      type: [String],
      enum: SAFETY_FLAGS,
      default: [],
    },
    hasSafetyHazard: {
      type: Boolean,
      default: false,
    },
    images: {
      type: [returnImageSchema],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= MAX_RETURN_IMAGES,
        message: `At most ${MAX_RETURN_IMAGES} photos can be attached to a return.`,
      },
    },
    reportedCondition: {
      type: String,
      enum: REPORTED_CONDITIONS,
      required: true,
    },
    verifiedCondition: {
      type: String,
      enum: [...REPORTED_CONDITIONS, 'NOT_INSPECTED'],
      default: 'NOT_INSPECTED',
    },
    eligibility: {
      windowDays: { type: Number, required: true },
      deliveredAt: { type: Date, default: null },
      windowEndsAt: { type: Date, default: null },
      evaluatedAt: { type: Date, required: true },
      status: {
        type: String,
        enum: ['ELIGIBLE', 'WINDOW_NOT_STARTED', 'EXPIRED_EXCEPTION_REVIEW'],
        required: true,
      },
      timezone: { type: String, default: RETURN_WINDOW_TIMEZONE },
      note: { type: String, default: '' },
    },
    decision: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    status: {
      type: String,
      enum: Object.values(RETURN_STATUSES),
      required: true,
    },
    resolutionType: {
      type: String,
      enum: [
        'PENDING',
        'PREVENTED_BY_INTERVENTION',
        'EXCHANGED',
        'RETURN_COMPLETED',
        'REJECTED',
        'CANCELLED',
      ],
      default: 'PENDING',
    },
    refundStatus: {
      type: String,
      enum: ['NOT_APPLICABLE', 'SIMULATED_PENDING', 'SIMULATED_COMPLETED'],
      default: 'NOT_APPLICABLE',
    },
    sellerDecisionReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },
    decidedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    // Set to false ONLY when status becomes CANCELLED so buyers can re-open a return.
    isActive: {
      type: Boolean,
      default: true,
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

// Partial unique index: only ONE active return per orderItemId.
// Cancelling sets isActive: false so a new return can be re-opened (7-day rules still apply).
returnSchema.index(
  { orderItemId: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);
returnSchema.index({ buyerId: 1, createdAt: -1 });
returnSchema.index({ sellerId: 1, status: 1, createdAt: -1 });
returnSchema.index({ orderId: 1 });
returnSchema.index({ productId: 1, createdAt: -1 });

export const Return = mongoose.model('Return', returnSchema);
