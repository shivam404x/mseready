import { Business } from '../models/Business.js';
import { Workspace } from '../models/Workspace.js';
import { Transaction } from '../models/Transaction.js';
import { Buyer } from '../models/Buyer.js';
import { getAccessibleBusinessContext } from '../middleware/rbac.js';
import { recordAuditLog } from '../services/auditService.js';

export async function listBusinesses(req, res, next) {
  try {
    const includeArchived = req.query.includeArchived === 'true';
    const ctx = await getAccessibleBusinessContext(req.user);

    const filter = { _id: { $in: ctx.businessIds } };
    if (!includeArchived) {
      filter.isArchived = false;
    }

    const businesses = await Business.find(filter).sort({ createdAt: -1 }).lean();

    const enriched = businesses.map((b) => {
      const access = ctx.permissionsByBusiness.get(String(b._id));
      return {
        ...b,
        accessRole: access?.role || 'viewer',
        isOwner: Boolean(access?.isOwner),
        permissions: access?.permissions || {},
      };
    });

    return res.json({
      success: true,
      data: { businesses: enriched },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createBusiness(req, res, next) {
  try {
    if (req.user.role === 'accountant') {
      // Accountants can create a business only if they also own one, or normally business owners create businesses;
      // allow business_owner and admin, and inform accountants clearly if needed, or allow creating own business profile
    }

    const business = await Business.create({
      ...req.body,
      ownerId: req.user._id,
    });

    await Workspace.create({
      name: `${business.tradeName || business.legalName} Workspace`,
      ownerId: req.user._id,
      businessId: business._id,
      description: `Document-readiness workspace for ${business.legalName}`,
    });

    await recordAuditLog({
      req,
      businessId: business._id,
      action: 'BUSINESS_CREATED',
      entityType: 'Business',
      entityId: business._id,
      summary: `Created business profile ${business.legalName}`,
    });

    return res.status(201).json({
      success: true,
      data: {
        business: {
          ...business.toObject(),
          accessRole: 'owner',
          isOwner: true,
          permissions: {
            viewTransactions: true,
            editTransactions: true,
            uploadDocuments: true,
            exportCasePack: true,
            manageBuyers: true,
          },
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateBusiness(req, res, next) {
  try {
    if (!req.businessAccess?.isOwner) {
      return res.status(403).json({
        success: false,
        error: 'Only the business owner can modify business profile details.',
      });
    }

    Object.assign(req.business, req.body);
    await req.business.save();

    await recordAuditLog({
      req,
      businessId: req.business._id,
      action: 'BUSINESS_UPDATED',
      entityType: 'Business',
      entityId: req.business._id,
      summary: `Updated business profile ${req.business.legalName}`,
    });

    return res.json({
      success: true,
      data: { business: req.business },
    });
  } catch (err) {
    return next(err);
  }
}

export async function toggleArchiveBusiness(req, res, next) {
  try {
    if (!req.businessAccess?.isOwner) {
      return res.status(403).json({
        success: false,
        error: 'Only the business owner can archive or restore a business profile.',
      });
    }

    req.business.isArchived = !req.business.isArchived;
    await req.business.save();

    await recordAuditLog({
      req,
      businessId: req.business._id,
      action: req.business.isArchived ? 'BUSINESS_ARCHIVED' : 'BUSINESS_RESTORED',
      entityType: 'Business',
      entityId: req.business._id,
      summary: `${req.business.isArchived ? 'Archived' : 'Restored'} business ${req.business.legalName}`,
    });

    return res.json({
      success: true,
      data: { business: req.business },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteBusiness(req, res, next) {
  try {
    if (!req.businessAccess?.isOwner) {
      return res.status(403).json({
        success: false,
        error: 'Only the business owner can delete a business profile.',
      });
    }

    const txCount = await Transaction.countDocuments({ businessId: req.business._id });
    if (txCount > 0) {
      return res.status(400).json({
        success: false,
        error:
          'Cannot permanently delete a business with existing transactions. Archive the business instead.',
      });
    }

    await Buyer.deleteMany({ businessId: req.business._id });
    await Workspace.deleteMany({ businessId: req.business._id });
    await Business.deleteOne({ _id: req.business._id });

    await recordAuditLog({
      req,
      businessId: req.business._id,
      action: 'BUSINESS_DELETED',
      entityType: 'Business',
      entityId: req.business._id,
      summary: `Deleted empty business ${req.business.legalName}`,
    });

    return res.json({ success: true, message: 'Business profile deleted.' });
  } catch (err) {
    return next(err);
  }
}
