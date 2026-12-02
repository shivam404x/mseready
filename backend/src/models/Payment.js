import mongoose from 'mongoose';

export const PAYMENT_METHODS = [
  'NEFT',
  'RTGS',
  'IMPS',
  'UPI',
  'Bank Transfer',
  'Cheque',
  'Demand Draft',
  'Cash',
  'Other',
];

const paymentSchema = new mongoose.Schema(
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
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Payment amount must be greater than zero'],
    },
    paymentDate: { type: Date, required: true, index: true },
    method: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'NEFT',
    },
    referenceNumber: { type: String, trim: true, maxlength: 120, default: '' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true }
);

paymentSchema.index({ transactionId: 1, paymentDate: -1 });

export const Payment = mongoose.model('Payment', paymentSchema);
