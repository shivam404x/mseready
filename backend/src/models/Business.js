import mongoose from 'mongoose';

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const UDYAM_REGEX = /^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/;

const businessSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    legalName: { type: String, required: true, trim: true, maxlength: 180 },
    tradeName: { type: String, trim: true, maxlength: 180, default: '' },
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
    udyamNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
      validate: {
        validator: (v) => !v || UDYAM_REGEX.test(v),
        message: 'Invalid Udyam Registration Number format (e.g., UDYAM-MH-01-0012345)',
      },
    },
    enterpriseCategory: {
      type: String,
      enum: ['Micro', 'Small', 'Medium'],
      default: 'Micro',
    },
    industry: { type: String, trim: true, maxlength: 100, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    address: {
      line1: { type: String, trim: true, default: '' },
      line2: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
    },
    bankDetails: {
      accountHolder: { type: String, trim: true, default: '' },
      bankName: { type: String, trim: true, default: '' },
      ifsc: { type: String, trim: true, uppercase: true, default: '' },
    },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

businessSchema.index({ ownerId: 1, isArchived: 1 });

export const Business = mongoose.model('Business', businessSchema);
