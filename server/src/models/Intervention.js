import mongoose from 'mongoose';
import { RECOVERY_ROUTES, ROUTE_STATUSES } from '../config/constants.js';

const interventionSchema = new mongoose.Schema(
  {
    returnId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Return',
      required: true,
    },
    type: {
      type: String,
      enum: Object.values(RECOVERY_ROUTES),
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    steps: {
      type: [String],
      default: [],
    },
    requestedExchange: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    source: {
      type: String,
      enum: ['RULE_ENGINE', 'SELLER', 'AI_SUGGESTION_REVIEWED'],
      default: 'RULE_ENGINE',
    },
    status: {
      type: String,
      enum: Object.values(ROUTE_STATUSES),
      default: ROUTE_STATUSES.SUGGESTED,
    },
    buyerResponse: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'DECLINED'],
      default: 'PENDING',
    },
    buyerResponseNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    successful: {
      type: Boolean,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

interventionSchema.index({ returnId: 1, createdAt: -1 });
interventionSchema.index({ status: 1, successful: 1, type: 1 });

export const Intervention = mongoose.model('Intervention', interventionSchema);
