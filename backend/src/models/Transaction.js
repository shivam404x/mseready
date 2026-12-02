import mongoose from 'mongoose';

export const TRANSACTION_STATUSES = [
  'Draft',
  'Active',
  'Partially Paid',
  'Paid',
  'Overdue',
  'Archived',
];

const transactionSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Buyer',
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    transactionCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    poNumber: { type: String, trim: true, maxlength: 80, default: '' },
    invoiceNumber: { type: String, trim: true, maxlength: 80, default: '' },
    invoiceAmount: {
      type: Number,
      required: true,
      min: [0, 'Invoice amount cannot be negative'],
    },
    paymentReceivedAmount: {
      type: Number,
      default: 0,
      min: [0, 'Payment received amount cannot be negative'],
    },
    outstandingAmount: {
      type: Number,
      default: 0,
      min: [0, 'Outstanding amount cannot be negative'],
    },
    currency: { type: String, default: 'INR', enum: ['INR'] },
    invoiceDate: { type: Date, required: true },
    paymentDueDate: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: TRANSACTION_STATUSES,
      default: 'Active',
      index: true,
    },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    notes: { type: String, trim: true, maxlength: 4000, default: '' },
    lastReminderSentAt: { type: Date },
  },
  { timestamps: true }
);

// Prevent duplicate transactionCode within the same business
transactionSchema.index({ businessId: 1, transactionCode: 1 }, { unique: true });

// Prevent duplicate non-empty invoiceNumber within the same business
transactionSchema.index(
  { businessId: 1, invoiceNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { invoiceNumber: { $type: 'string', $gt: '' } },
  }
);

transactionSchema.index({ businessId: 1, status: 1, paymentDueDate: 1 });

export function computeTransactionFinancials({
  invoiceAmount,
  paymentReceivedAmount = 0,
  paymentDueDate,
  requestedStatus,
}) {
  const inv = Math.round((Number(invoiceAmount) || 0) * 100) / 100;
  const paid = Math.round((Number(paymentReceivedAmount) || 0) * 100) / 100;
  if (paid > inv) {
    const err = new Error('Payment received amount cannot exceed invoice amount');
    err.statusCode = 400;
    throw err;
  }

  const outstanding = Math.round((inv - paid) * 100) / 100;

  let status = requestedStatus;
  if (requestedStatus === 'Archived') {
    status = 'Archived';
  } else if (requestedStatus === 'Draft' && paid === 0) {
    status = 'Draft';
  } else if (outstanding === 0 && inv > 0) {
    status = 'Paid';
  } else if (paid > 0 && outstanding > 0) {
    status = 'Partially Paid';
  } else {
    const now = new Date();
    const due = new Date(paymentDueDate);
    if (!Number.isNaN(due.getTime()) && due < now) {
      status = 'Overdue';
    } else {
      status = 'Active';
    }
  }

  return {
    invoiceAmount: inv,
    paymentReceivedAmount: paid,
    outstandingAmount: outstanding,
    status,
  };
}

export const Transaction = mongoose.model('Transaction', transactionSchema);
