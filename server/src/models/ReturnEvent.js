import mongoose from 'mongoose';

const returnEventSchema = new mongoose.Schema(
  {
    returnId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Return',
      required: true,
    },
    eventType: {
      type: String,
      enum: [
        'STATUS_CHANGE',
        'DECISION_EVALUATED',
        'AI_ASSESSED',
        'INTERVENTION_RESPONSE',
        'SELLER_DECISION',
        'RECOVERY_UPDATE',
        'NOTE',
      ],
      required: true,
    },
    previousStatus: {
      type: String,
      default: null,
    },
    newStatus: {
      type: String,
      default: null,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    changedByRole: {
      type: String,
      enum: ['BUYER', 'SELLER', 'SYSTEM'],
      required: true,
    },
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    timestamp: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
  }
);

returnEventSchema.index({ returnId: 1, timestamp: 1 });

export const ReturnEvent = mongoose.model('ReturnEvent', returnEventSchema);
