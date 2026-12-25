import mongoose from 'mongoose';
import { RECOVERY_ROUTES, RETURN_REASONS } from '../config/constants.js';

const AI_STATUSES = [
  'SUCCEEDED',
  'FALLBACK',
  'FAILED',
  'TIMEOUT',
  'INVALID_JSON',
  'RATE_LIMITED',
  'NO_API_KEY',
  'SKIPPED_SAFETY_HAZARD',
];

const aiAssessmentSchema = new mongoose.Schema(
  {
    returnId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Return',
      required: true,
    },
    model: {
      type: String,
      required: true,
      trim: true,
    },
    promptVersion: {
      type: String,
      required: true,
      default: 'v1.0',
    },
    status: {
      type: String,
      enum: AI_STATUSES,
      required: true,
    },
    // Explicit transparency flag so UI always tells the buyer when AI actually ran
    usedAi: {
      type: Boolean,
      default: false,
    },
    predictedReason: {
      type: String,
      enum: [...RETURN_REASONS, null],
      default: null,
    },
    suggestedRoute: {
      type: String,
      enum: [...Object.values(RECOVERY_ROUTES), null],
      default: null,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      default: null,
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    troubleshootingSuggestions: {
      type: [String],
      default: [],
    },
    imageObservations: {
      type: [String],
      default: [],
    },
    rawOutput: {
      type: String,
      maxlength: 4000,
      default: '',
    },
    fallbackReason: {
      type: String,
      trim: true,
      maxlength: 200,
      default: null,
    },
    attempts: {
      type: Number,
      default: 1,
      min: 1,
    },
    latencyMs: {
      type: Number,
      default: 0,
      min: 0,
    },
    humanReviewed: {
      type: Boolean,
      default: false,
    },
    acceptedBySeller: {
      type: Boolean,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
  }
);

aiAssessmentSchema.index({ returnId: 1, createdAt: -1 });
aiAssessmentSchema.index({ humanReviewed: 1, createdAt: -1 });
aiAssessmentSchema.index({ status: 1, createdAt: -1 });

export const AiAssessment = mongoose.model('AiAssessment', aiAssessmentSchema);
