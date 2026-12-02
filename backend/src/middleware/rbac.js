import { Business } from '../models/Business.js';
import { WorkspaceMembership } from '../models/WorkspaceMembership.js';

/**
 * Resolves all business IDs a user is authorized to access, plus per-business permissions.
 * - Admin: does NOT automatically view private business customer documents unless they own them;
 *   Platform Admin uses /api/admin for aggregate stats & user management.
 * - Business Owner: full access to businesses they own + any workspace businesses explicitly shared with them.
 * - Accountant: ONLY businesses where an active WorkspaceMembership explicitly grants access.
 */
export async function getAccessibleBusinessContext(user) {
  const ownedBusinesses = await Business.find({ ownerId: user._id }).lean();
  const memberships = await WorkspaceMembership.find({
    userId: user._id,
    status: 'active',
  }).lean();

  const businessIds = new Set(ownedBusinesses.map((b) => String(b._id)));
  const permissionsByBusiness = new Map();

  for (const b of ownedBusinesses) {
    permissionsByBusiness.set(String(b._id), {
      isOwner: true,
      role: 'owner',
      permissions: {
        viewTransactions: true,
        editTransactions: true,
        uploadDocuments: true,
        exportCasePack: true,
        manageBuyers: true,
      },
    });
  }

  for (const m of memberships) {
    const bId = String(m.businessId);
    if (!permissionsByBusiness.has(bId)) {
      businessIds.add(bId);
      permissionsByBusiness.set(bId, {
        isOwner: false,
        role: m.role,
        membershipId: m._id,
        permissions: m.permissions,
      });
    }
  }

  return {
    businessIds: Array.from(businessIds),
    permissionsByBusiness,
  };
}

/**
 * Middleware to verify the current user has access to a specific businessId
 * and optionally a specific workspace permission flag.
 */
export function requireBusinessAccess(permissionKey = null, source = 'auto') {
  return async (req, res, next) => {
    try {
      let businessId = null;
      if (source === 'params') businessId = req.params.businessId || req.params.id;
      else if (source === 'body') businessId = req.body.businessId;
      else if (source === 'query') businessId = req.query.businessId;
      else {
        businessId =
          req.params.businessId ||
          req.body?.businessId ||
          req.query?.businessId;
      }

      if (!businessId) {
        return res.status(400).json({
          success: false,
          error: 'businessId is required for this operation.',
        });
      }

      const business = await Business.findById(businessId);
      if (!business) {
        return res.status(404).json({
          success: false,
          error: 'Business profile not found.',
        });
      }

      const isOwner = String(business.ownerId) === String(req.user._id);
      if (isOwner) {
        req.business = business;
        req.businessAccess = {
          isOwner: true,
          role: 'owner',
          permissions: {
            viewTransactions: true,
            editTransactions: true,
            uploadDocuments: true,
            exportCasePack: true,
            manageBuyers: true,
          },
        };
        return next();
      }

      // Non-owners MUST have an explicit active WorkspaceMembership
      const membership = await WorkspaceMembership.findOne({
        businessId: business._id,
        userId: req.user._id,
        status: 'active',
      });

      if (!membership) {
        return res.status(403).json({
          success: false,
          error: 'Access denied. You are not authorized for this business workspace.',
        });
      }

      if (permissionKey && !membership.permissions?.[permissionKey]) {
        return res.status(403).json({
          success: false,
          error: `Permission denied: requires "${permissionKey}" access in this workspace.`,
        });
      }

      req.business = business;
      req.businessAccess = {
        isOwner: false,
        role: membership.role,
        membershipId: membership._id,
        permissions: membership.permissions,
      };
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
