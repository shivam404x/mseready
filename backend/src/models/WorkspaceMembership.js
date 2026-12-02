import mongoose from 'mongoose';

const workspaceMembershipSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    invitedEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['accountant', 'viewer'],
      default: 'accountant',
    },
    permissions: {
      viewTransactions: { type: Boolean, default: true },
      editTransactions: { type: Boolean, default: false },
      uploadDocuments: { type: Boolean, default: true },
      exportCasePack: { type: Boolean, default: true },
      manageBuyers: { type: Boolean, default: false },
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'revoked', 'declined'],
      default: 'pending',
      index: true,
    },
    acceptedAt: { type: Date },
    revokedAt: { type: Date },
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

workspaceMembershipSchema.index({ businessId: 1, invitedEmail: 1 });
workspaceMembershipSchema.index({ userId: 1, status: 1 });

export const WorkspaceMembership = mongoose.model(
  'WorkspaceMembership',
  workspaceMembershipSchema
);
