import mongoose from 'mongoose';
import { RECOVERY_ROUTES, REPORTED_CONDITIONS, ROUTE_STATUSES } from '../config/constants.js';

const recoveryRecordSchema = new mongoose.Schema(
  {
    returnId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Return',
      required: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    route: {
      type: String,
      enum: Object.values(RECOVERY_ROUTES),
      required: true,
    },
    conditionAfterInspection: {
      type: String,
      enum: [...REPORTED_CONDITIONS, 'NOT_INSPECTED', 'HAZARDOUS'],
      default: 'NOT_INSPECTED',
    },
    recoveryStatus: {
      type: String,
      enum: Object.values(ROUTE_STATUSES),
      default: ROUTE_STATUSES.SUGGESTED,
    },
    recoveredValuePaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'recoveredValuePaise must be an integer (INR paise).',
      },
    },
    estimatedCostPaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'estimatedCostPaise must be an integer (INR paise).',
      },
    },
    isValueEstimate: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

recoveryRecordSchema.index({ returnId: 1, createdAt: -1 });
recoveryRecordSchema.index({ sellerId: 1, recoveryStatus: 1, route: 1 });
recoveryRecordSchema.index({ sellerId: 1, completedAt: -1 });

export const RecoveryRecord = mongoose.model('RecoveryRecord', recoveryRecordSchema);
