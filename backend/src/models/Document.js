import mongoose from 'mongoose';

export const DOCUMENT_CATEGORIES = [
  'Purchase Order',
  'Invoice',
  'Delivery Challan',
  'E-way Bill',
  'Delivery Proof',
  'Buyer Acknowledgement',
  'Email Correspondence',
  'Payment Proof',
  'Other Supporting Documents',
];

const replaceHistorySchema = new mongoose.Schema(
  {
    version: { type: Number, required: true },
    originalFilename: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storageDriver: { type: String, enum: ['local', 's3'], required: true },
    storageKey: { type: String, required: true },
    replacedAt: { type: Date, default: Date.now },
    replacedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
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
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: {
      type: String,
      enum: DOCUMENT_CATEGORIES,
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 220 },
    originalFilename: { type: String, required: true, trim: true, maxlength: 260 },
    mimeType: {
      type: String,
      required: true,
      enum: ['application/pdf', 'image/jpeg', 'image/png'],
    },
    sizeBytes: { type: Number, required: true, min: 1 },
    storageDriver: { type: String, enum: ['local', 's3'], required: true },
    storageKey: { type: String, required: true, select: false },
    sha256: { type: String, default: '' },
    version: { type: Number, default: 1, min: 1 },
    replaceHistory: { type: [replaceHistorySchema], default: [], select: false },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

documentSchema.index({ transactionId: 1, isDeleted: 1, category: 1 });
documentSchema.index({ businessId: 1, isDeleted: 1, createdAt: -1 });

export const Document = mongoose.model('Document', documentSchema);
