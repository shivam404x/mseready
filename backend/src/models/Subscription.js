import mongoose from 'mongoose';

export const PLAN_CATALOG = {
  free_starter: {
    code: 'free_starter',
    name: 'Free Starter',
    priceDisplay: '₹0 / month',
    billingCycle: 'monthly',
    summary: 'Basic transaction management, limited document storage, and rule-based checklist.',
    limits: {
      maxTransactions: 25,
      maxStorageBytes: 50 * 1024 * 1024, // 50 MB
      maxCaseExportsPerMonth: 3,
      maxBusinesses: 1,
    },
  },
  pay_per_case: {
    code: 'pay_per_case',
    name: 'Pay-Per-Case',
    priceDisplay: '₹199 – ₹499 / case export',
    billingCycle: 'per_case',
    summary: 'On-demand PDF case pack exports and expanded attachment bundles for individual disputes.',
    limits: {
      maxTransactions: 100,
      maxStorageBytes: 250 * 1024 * 1024, // 250 MB
      maxCaseExportsPerMonth: 20,
      maxBusinesses: 2,
    },
  },
  monthly_workspace: {
    code: 'monthly_workspace',
    name: 'Monthly Workspace',
    priceDisplay: '₹299 – ₹799 / month',
    billingCycle: 'monthly',
    summary: 'Ongoing receivable tracking, automated due reminders, and priority PDF case packs.',
    limits: {
      maxTransactions: 500,
      maxStorageBytes: 2 * 1024 * 1024 * 1024, // 2 GB
      maxCaseExportsPerMonth: 100,
      maxBusinesses: 5,
    },
  },
  professional_workspace: {
    code: 'professional_workspace',
    name: 'Professional Workspace',
    priceDisplay: 'Custom pricing',
    billingCycle: 'custom',
    summary: 'Multi-client workspace for Chartered Accountants, advisors, and MSME consultants.',
    limits: {
      maxTransactions: 5000,
      maxStorageBytes: 10 * 1024 * 1024 * 1024, // 10 GB
      maxCaseExportsPerMonth: 1000,
      maxBusinesses: 50,
    },
  },
};

const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    planCode: {
      type: String,
      enum: Object.keys(PLAN_CATALOG),
      default: 'free_starter',
    },
    requestedPlanCode: {
      type: String,
      enum: [...Object.keys(PLAN_CATALOG), ''],
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'pending_payment_provider', 'pending_sales_validation'],
      default: 'active',
    },
    caseExportsThisMonth: { type: Number, default: 0, min: 0 },
    usageResetAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true }
);

export const Subscription = mongoose.model('Subscription', subscriptionSchema);
