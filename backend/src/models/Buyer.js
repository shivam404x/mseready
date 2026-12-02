import mongoose from 'mongoose';
import { GSTIN_REGEX } from './Business.js';

const buyerSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    companyName: { type: String, required: true, trim: true, maxlength: 180 },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
      validate: {
        validator: (v) => !v || GSTIN_REGEX.test(v),
        message: 'Invalid Indian GSTIN format (15-character GSTIN expected)',
      },
    },
    contactPerson: { type: String, trim: true, maxlength: 120, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, maxlength: 25, default: '' },
    address: {
      line1: { type: String, trim: true, default: '' },
      line2: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
    },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

buyerSchema.index({ businessId: 1, companyName: 1 });
buyerSchema.index({ businessId: 1, isArchived: 1 });

export const Buyer = mongoose.model('Buyer', buyerSchema);
