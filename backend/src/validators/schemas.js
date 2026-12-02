import { z } from 'zod';
import { GSTIN_REGEX, UDYAM_REGEX } from '../models/Business.js';
import { TRANSACTION_STATUSES } from '../models/Transaction.js';
import { DOCUMENT_CATEGORIES } from '../models/Document.js';
import { TIMELINE_EVENT_TYPES } from '../models/TimelineEvent.js';
import { PAYMENT_METHODS } from '../models/Payment.js';

const optionalGstin = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => !v || GSTIN_REGEX.test(v), {
    message: 'Invalid Indian GSTIN format (15-character GSTIN expected, e.g. 27AABCU9603R1ZM)',
  })
  .optional()
  .default('');

const optionalUdyam = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => !v || UDYAM_REGEX.test(v), {
    message: 'Invalid Udyam number format (e.g. UDYAM-MH-01-0012345)',
  })
  .optional()
  .default('');

const optionalEmail = z
  .string()
  .trim()
  .refine((v) => !v || z.string().email().safeParse(v).success, {
    message: 'Invalid email address',
  })
  .optional()
  .default('');

const addressSchema = z
  .object({
    line1: z.string().trim().max(200).optional().default(''),
    line2: z.string().trim().max(200).optional().default(''),
    city: z.string().trim().max(100).optional().default(''),
    state: z.string().trim().max(100).optional().default(''),
    pincode: z
      .string()
      .trim()
      .refine((v) => !v || /^[1-9][0-9]{5}$/.test(v), {
        message: 'Invalid 6-digit Indian PIN code',
      })
      .optional()
      .default(''),
  })
  .optional()
  .default({});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[0-9]/, 'Password must include a number'),
  role: z.enum(['business_owner', 'accountant']).optional().default('business_owner'),
  phone: z.string().trim().max(25).optional().default(''),
  jobTitle: z.string().trim().max(100).optional().default(''),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(25).optional(),
  jobTitle: z.string().trim().max(100).optional(),
  notificationPreferences: z
    .object({
      inAppEnabled: z.boolean().optional(),
      emailEnabled: z.boolean().optional(),
      emailConsentGiven: z.boolean().optional(),
      dueSoonDays: z.number().int().min(1).max(30).optional(),
      overdueAlerts: z.boolean().optional(),
      missingDocAlerts: z.boolean().optional(),
      followUpAlerts: z.boolean().optional(),
    })
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const businessSchema = z.object({
  legalName: z.string().trim().min(2, 'Business legal name is required').max(180),
  tradeName: z.string().trim().max(180).optional().default(''),
  gstin: optionalGstin,
  udyamNumber: optionalUdyam,
  enterpriseCategory: z.enum(['Micro', 'Small', 'Medium']).optional().default('Micro'),
  industry: z.string().trim().max(100).optional().default(''),
  email: optionalEmail,
  phone: z.string().trim().max(25).optional().default(''),
  address: addressSchema,
  bankDetails: z
    .object({
      accountHolder: z.string().trim().max(140).optional().default(''),
      bankName: z.string().trim().max(140).optional().default(''),
      ifsc: z.string().trim().max(20).optional().default(''),
    })
    .optional()
    .default({}),
});

export const buyerSchema = z.object({
  businessId: z.string().min(1, 'businessId is required'),
  companyName: z.string().trim().min(2, 'Buyer company name is required').max(180),
  gstin: optionalGstin,
  contactPerson: z.string().trim().max(120).optional().default(''),
  email: optionalEmail,
  phone: z.string().trim().max(25).optional().default(''),
  address: addressSchema,
  notes: z.string().trim().max(2000).optional().default(''),
});

export const transactionSchema = z.object({
  businessId: z.string().min(1, 'businessId is required'),
  buyerId: z.string().min(1, 'buyerId is required'),
  transactionCode: z.string().trim().max(40).optional(),
  poNumber: z.string().trim().max(80).optional().default(''),
  invoiceNumber: z.string().trim().max(80).optional().default(''),
  invoiceAmount: z.coerce.number().min(0, 'Invoice amount must be 0 or greater'),
  paymentReceivedAmount: z.coerce.number().min(0).optional().default(0),
  invoiceDate: z.string().min(1, 'Invoice date is required'),
  paymentDueDate: z.string().min(1, 'Payment due date is required'),
  status: z.enum(TRANSACTION_STATUSES).optional(),
  description: z.string().trim().max(2000).optional().default(''),
  notes: z.string().trim().max(4000).optional().default(''),
});

export const transactionUpdateSchema = transactionSchema
  .omit({ businessId: true })
  .partial();

export const paymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentDate: z.string().min(1, 'Payment date is required'),
  method: z.enum(PAYMENT_METHODS).optional().default('NEFT'),
  referenceNumber: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const timelineCreateSchema = z.object({
  eventType: z.enum(TIMELINE_EVENT_TYPES),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().default(''),
  eventDate: z.string().min(1, 'Event date is required'),
});

export const timelineUpdateSchema = z.object({
  eventType: z.enum(TIMELINE_EVENT_TYPES).optional(),
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  eventDate: z.string().optional(),
  reason: z.string().trim().min(2, 'Please provide a reason for correcting the event').max(500),
});

export const documentUpdateSchema = z.object({
  title: z.string().trim().min(1).max(220).optional(),
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const workspaceInviteSchema = z.object({
  businessId: z.string().min(1, 'businessId is required'),
  invitedEmail: z.string().trim().email('Valid email is required').toLowerCase(),
  role: z.enum(['accountant', 'viewer']).optional().default('accountant'),
  permissions: z
    .object({
      viewTransactions: z.boolean().optional().default(true),
      editTransactions: z.boolean().optional().default(false),
      uploadDocuments: z.boolean().optional().default(true),
      exportCasePack: z.boolean().optional().default(true),
      manageBuyers: z.boolean().optional().default(false),
    })
    .optional(),
});

export const workspacePermissionsSchema = z.object({
  role: z.enum(['accountant', 'viewer']).optional(),
  permissions: z.object({
    viewTransactions: z.boolean().optional(),
    editTransactions: z.boolean().optional(),
    uploadDocuments: z.boolean().optional(),
    exportCasePack: z.boolean().optional(),
    manageBuyers: z.boolean().optional(),
  }),
});

export const contactInquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  company: z.string().trim().max(160).optional().default(''),
  message: z.string().trim().min(10, 'Please enter at least 10 characters').max(2000),
});
