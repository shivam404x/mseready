import { Workspace } from '../models/Workspace.js';
import { WorkspaceMembership } from '../models/WorkspaceMembership.js';
import { Business } from '../models/Business.js';
import { User } from '../models/User.js';
import { Transaction } from '../models/Transaction.js';
import { Document } from '../models/Document.js';
import { Payment } from '../models/Payment.js';
import { Notification } from '../models/Notification.js';
import { evaluateDocumentChecklist } from '../services/checklistService.js';
import { recordAuditLog } from '../services/auditService.js';

export async function listWorkspaceOverview(req, res, next) {
  try {
    const ownedBusinesses = await Business.find({ ownerId: req.user._id }).lean();
    const ownedBusinessIds = ownedBusinesses.map((b) => b._id);

    const [ownedMemberships, myClientMemberships, pendingInvites] = await Promise.all([
      WorkspaceMembership.find({ businessId: { $in: ownedBusinessIds } })
        .populate('userId', 'name email role status')
        .populate('businessId', 'legalName tradeName gstin')
        .sort({ createdAt: -1 })
        .lean(),
      WorkspaceMembership.find({
        userId: req.user._id,
        status: 'active',
      })
        .populate('businessId', 'legalName tradeName gstin udyamNumber enterpriseCategory')
        .populate('invitedBy', 'name email')
        .sort({ acceptedAt: -1 })
        .lean(),
      WorkspaceMembership.find({
        $or: [{ userId: req.user._id }, { invitedEmail: req.user.email }],
        status: 'pending',
      })
        .populate('businessId', 'legalName tradeName gstin')
        .populate('invitedBy', 'name email')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return res.json({
      success: true,
      data: {
        ownedBusinesses,
        ownedMemberships,
        clientWorkspaces: myClientMemberships,
        pendingInvites,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function inviteWorkspaceMember(req, res, next) {
  try {
    const { businessId, invitedEmail, role, permissions } = req.body;

    if (!req.businessAccess?.isOwner) {
      return res.status(403).json({
        success: false,
        error: 'Only the business owner can invite accountants or advisors.',
      });
    }

    if (invitedEmail === req.user.email) {
      return res.status(400).json({
        success: false,
        error: 'You are already the owner of this business workspace.',
      });
    }

    let workspace = await Workspace.findOne({ businessId });
    if (!workspace) {
      workspace = await Workspace.create({
        name: `${req.business.tradeName || req.business.legalName} Workspace`,
        ownerId: req.user._id,
        businessId,
      });
    }

    const existing = await WorkspaceMembership.findOne({
      businessId,
      invitedEmail,
      status: { $in: ['pending', 'active'] },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'An active or pending invitation already exists for this email.',
      });
    }

    const invitedUser = await User.findOne({ email: invitedEmail });

    const membership = await WorkspaceMembership.create({
      workspaceId: workspace._id,
      businessId,
      userId: invitedUser?._id,
      invitedEmail,
      invitedBy: req.user._id,
      role: role || 'accountant',
      permissions: permissions || {
        viewTransactions: true,
        editTransactions: false,
        uploadDocuments: true,
        exportCasePack: true,
        manageBuyers: false,
      },
      status: 'pending',
    });

    if (invitedUser) {
      await Notification.create({
        userId: invitedUser._id,
        businessId,
        type: 'workspace_invite',
        title: `Workspace Invitation: ${req.business.legalName}`,
        message: `${req.user.name} invited you to collaborate as ${membership.role} on ${req.business.legalName}.`,
        severity: 'info',
      });
    }

    await recordAuditLog({
      req,
      businessId,
      action: 'WORKSPACE_MEMBER_INVITED',
      entityType: 'WorkspaceMembership',
      entityId: membership._id,
      summary: `Invited ${invitedEmail} as ${membership.role}`,
    });

    return res.status(201).json({
      success: true,
      data: { membership },
    });
  } catch (err) {
    return next(err);
  }
}

export async function respondToWorkspaceInvite(req, res, next) {
  try {
    const { action } = req.body; // 'accept' or 'decline'
    if (!['accept', 'decline'].includes(action)) {
      return res.status(400).json({ success: false, error: 'Action must be accept or decline.' });
    }

    const membership = await WorkspaceMembership.findById(req.params.id);
    if (!membership || membership.status !== 'pending') {
      return res.status(404).json({
        success: false,
        error: 'Pending workspace invitation not found.',
      });
    }

    const matchesUser =
      (membership.userId && String(membership.userId) === String(req.user._id)) ||
      membership.invitedEmail === req.user.email;

    if (!matchesUser) {
      return res.status(403).json({
        success: false,
        error: 'This invitation belongs to a different account.',
      });
    }

    membership.userId = req.user._id;
    membership.status = action === 'accept' ? 'active' : 'declined';
    if (action === 'accept') {
      membership.acceptedAt = new Date();
    }
    await membership.save();

    await recordAuditLog({
      req,
      businessId: membership.businessId,
      action: action === 'accept' ? 'WORKSPACE_INVITE_ACCEPTED' : 'WORKSPACE_INVITE_DECLINED',
      entityType: 'WorkspaceMembership',
      entityId: membership._id,
      summary: `${req.user.email} ${action}ed workspace invitation`,
    });

    return res.json({ success: true, data: { membership } });
  } catch (err) {
    return next(err);
  }
}

export async function updateMembershipPermissions(req, res, next) {
  try {
    const membership = await WorkspaceMembership.findById(req.params.id);
    if (!membership) {
      return res.status(404).json({ success: false, error: 'Membership not found.' });
    }

    const business = await Business.findById(membership.businessId);
    if (!business || String(business.ownerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        error: 'Only the business owner can update workspace permissions.',
      });
    }

    if (req.body.role) membership.role = req.body.role;
    if (req.body.permissions) {
      membership.permissions = {
        ...membership.permissions.toObject?.(),
        ...membership.permissions,
        ...req.body.permissions,
      };
    }
    await membership.save();

    await recordAuditLog({
      req,
      businessId: business._id,
      action: 'WORKSPACE_PERMISSIONS_UPDATED',
      entityType: 'WorkspaceMembership',
      entityId: membership._id,
      summary: `Updated permissions for ${membership.invitedEmail}`,
    });

    return res.json({ success: true, data: { membership } });
  } catch (err) {
    return next(err);
  }
}

export async function revokeMembership(req, res, next) {
  try {
    const membership = await WorkspaceMembership.findById(req.params.id);
    if (!membership) {
      return res.status(404).json({ success: false, error: 'Membership not found.' });
    }

    const business = await Business.findById(membership.businessId);
    if (!business || String(business.ownerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        error: 'Only the business owner can revoke workspace access.',
      });
    }

    membership.status = 'revoked';
    membership.revokedAt = new Date();
    membership.revokedBy = req.user._id;
    await membership.save();

    await recordAuditLog({
      req,
      businessId: business._id,
      action: 'WORKSPACE_ACCESS_REVOKED',
      entityType: 'WorkspaceMembership',
      entityId: membership._id,
      summary: `Revoked access for ${membership.invitedEmail}`,
    });

    return res.json({
      success: true,
      message: 'Workspace access revoked immediately.',
      data: { membership },
    });
  } catch (err) {
    return next(err);
  }
}

export async function exportClientBusinessSummaryCsv(req, res, next) {
  try {
    const { businessId } = req.params;
    const business = await Business.findById(businessId).lean();
    if (!business) {
      return res.status(404).json({ success: false, error: 'Business not found.' });
    }

    const isOwner = String(business.ownerId) === String(req.user._id);
    if (!isOwner) {
      const membership = await WorkspaceMembership.findOne({
        businessId,
        userId: req.user._id,
        status: 'active',
      }).lean();
      if (!membership || !membership.permissions?.viewTransactions) {
        return res.status(403).json({
          success: false,
          error: 'You do not have authorized access to export summaries for this client.',
        });
      }
    }

    const transactions = await Transaction.find({ businessId, status: { $ne: 'Archived' } })
      .populate('buyerId', 'companyName gstin')
      .sort({ invoiceDate: -1 })
      .lean();

    const txIds = transactions.map((t) => t._id);
    const [docs, payments] = await Promise.all([
      Document.find({ transactionId: { $in: txIds }, isDeleted: false }).lean(),
      Payment.find({ transactionId: { $in: txIds } }).lean(),
    ]);

    const rows = [
      [
        'Transaction Code',
        'Buyer',
        'Buyer GSTIN',
        'PO Number',
        'Invoice Number',
        'Invoice Date',
        'Due Date',
        'Status',
        'Invoice Amount (INR)',
        'Paid (INR)',
        'Outstanding (INR)',
        'Completeness %',
        'Missing Documents',
      ].join(','),
    ];

    for (const tx of transactions) {
      const tDocs = docs.filter((d) => String(d.transactionId) === String(tx._id));
      const tPays = payments.filter((p) => String(p.transactionId) === String(tx._id));
      const cl = evaluateDocumentChecklist({ transaction: tx, documents: tDocs, payments: tPays });

      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      rows.push(
        [
          esc(tx.transactionCode),
          esc(tx.buyerId?.companyName || ''),
          esc(tx.buyerId?.gstin || ''),
          esc(tx.poNumber || ''),
          esc(tx.invoiceNumber || ''),
          esc(tx.invoiceDate ? new Date(tx.invoiceDate).toISOString().slice(0, 10) : ''),
          esc(tx.paymentDueDate ? new Date(tx.paymentDueDate).toISOString().slice(0, 10) : ''),
          esc(tx.status),
          tx.invoiceAmount,
          tx.paymentReceivedAmount,
          tx.outstandingAmount,
          `${cl.completenessPercentage}%`,
          esc(cl.missingDocuments.join('; ')),
        ].join(',')
      );
    }

    await recordAuditLog({
      req,
      businessId,
      action: 'CLIENT_SUMMARY_EXPORTED',
      entityType: 'Business',
      entityId: businessId,
      summary: `Exported CSV summary for ${business.legalName}`,
    });

    const csv = rows.join('\n');
    const safeSlug = business.legalName.replace(/[^a-zA-Z0-9_-]/g, '_');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="MSEReady-Summary-${safeSlug}.csv"`
    );
    return res.send(csv);
  } catch (err) {
    return next(err);
  }
}
