import mongoose from 'mongoose';

export const TIMELINE_EVENT_TYPES = [
  'Purchase order created',
  'Invoice generated',
  'Goods dispatched',
  'Delivery completed',
  'Buyer acknowledgement received',
  'Payment due date',
  'Payment received',
  'Follow-up reminder sent',
  'Additional document uploaded',
  'Note added',
];

const correctionHistorySchema = new mongoose.Schema(
  {
    previousTitle: String,
    previousDescription: String,
    previousEventDate: Date,
    previousEventType: String,
    reason: { type: String, trim: true, maxlength: 500, default: 'Record updated' },
    editedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    editedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const timelineEventSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    eventType: {
      type: String,
      enum: TIMELINE_EVENT_TYPES,
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    eventDate: { type: Date, required: true, index: true },
    relatedDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    relatedPaymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    isCorrected: { type: Boolean, default: false },
    correctionHistory: { type: [correctionHistorySchema], default: [] },
  },
  { timestamps: true }
);

timelineEventSchema.index({ transactionId: 1, eventDate: 1, createdAt: 1 });

export const TimelineEvent = mongoose.model('TimelineEvent', timelineEventSchema);
