import { Buyer } from '../models/Buyer.js';
import { Transaction } from '../models/Transaction.js';
import { getAccessibleBusinessContext } from '../middleware/rbac.js';
import { recordAuditLog } from '../services/auditService.js';

export async function listBuyers(req, res, next) {
  try {
    const ctx = await getAccessibleBusinessContext(req.user);
    const { businessId, search = '', includeArchived = 'false', page = 1, limit = 20 } = req.query;

    const targetBusinessIds =
      businessId && ctx.businessIds.includes(businessId) ? [businessId] : ctx.businessIds;

    if (businessId && !ctx.businessIds.includes(businessId)) {
      return res.status(403).json({ success: false, error: 'Access denied for this business.' });
    }

    const filter = { businessId: { $in: targetBusinessIds } };
    if (includeArchived !== 'true') {
      filter.isArchived = false;
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { companyName: regex },
        { gstin: regex },
        { contactPerson: regex },
        { email: regex },
        { phone: regex },
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

    const [buyers, total] = await Promise.all([
      Buyer.find(filter)
        .populate('businessId', 'legalName tradeName')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Buyer.countDocuments(filter),
    ]);

    const buyerIds = buyers.map((b) => b._id);
    const txAgg = await Transaction.aggregate([
      { $match: { buyerId: { $in: buyerIds }, status: { $ne: 'Archived' } } },
      {
        $group: {
          _id: '$buyerId',
          transactionCount: { $sum: 1 },
          totalInvoiced: { $sum: '$invoiceAmount' },
          totalOutstanding: { $sum: '$outstandingAmount' },
        },
      },
    ]);

    const statsMap = new Map(txAgg.map((a) => [String(a._id), a]));
    const enriched = buyers.map((b) => {
      const st = statsMap.get(String(b._id));
      return {
        ...b,
        stats: {
          transactionCount: st?.transactionCount || 0,
          totalInvoiced: st?.totalInvoiced || 0,
          totalOutstanding: st?.totalOutstanding || 0,
        },
      };
    });

    return res.json({
      success: true,
      data: {
        buyers: enriched,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getBuyerDetail(req, res, next) {
  try {
    const buyer = await Buyer.findById(req.params.id).populate('businessId', 'legalName tradeName').lean();
    if (!buyer) {
      return res.status(404).json({ success: false, error: 'Buyer not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    const bId = String(buyer.businessId?._id || buyer.businessId);
    if (!ctx.businessIds.includes(bId)) {
      return res.status(403).json({ success: false, error: 'Access denied for this buyer.' });
    }

    const transactions = await Transaction.find({ buyerId: buyer._id })
      .sort({ invoiceDate: -1 })
      .lean();

    return res.json({
      success: true,
      data: { buyer, transactions },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createBuyer(req, res, next) {
  try {
    const buyer = await Buyer.create({
      ...req.body,
      createdBy: req.user._id,
    });

    await recordAuditLog({
      req,
      businessId: req.body.businessId,
      action: 'BUYER_CREATED',
      entityType: 'Buyer',
      entityId: buyer._id,
      summary: `Added buyer ${buyer.companyName}`,
    });

    return res.status(201).json({
      success: true,
      data: { buyer },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateBuyer(req, res, next) {
  try {
    const buyer = await Buyer.findById(req.params.id);
    if (!buyer) {
      return res.status(404).json({ success: false, error: 'Buyer not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    const access = ctx.permissionsByBusiness.get(String(buyer.businessId));
    if (!access || (!access.isOwner && !access.permissions?.manageBuyers)) {
      return res.status(403).json({ success: false, error: 'Permission denied to edit buyer.' });
    }

    const { businessId: _ignored, ...updates } = req.body;
    Object.assign(buyer, updates);
    await buyer.save();

    await recordAuditLog({
      req,
      businessId: buyer.businessId,
      action: 'BUYER_UPDATED',
      entityType: 'Buyer',
      entityId: buyer._id,
      summary: `Updated buyer ${buyer.companyName}`,
    });

    return res.json({ success: true, data: { buyer } });
  } catch (err) {
    return next(err);
  }
}

export async function toggleArchiveBuyer(req, res, next) {
  try {
    const buyer = await Buyer.findById(req.params.id);
    if (!buyer) {
      return res.status(404).json({ success: false, error: 'Buyer not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    const access = ctx.permissionsByBusiness.get(String(buyer.businessId));
    if (!access || (!access.isOwner && !access.permissions?.manageBuyers)) {
      return res.status(403).json({ success: false, error: 'Permission denied.' });
    }

    buyer.isArchived = !buyer.isArchived;
    await buyer.save();

    await recordAuditLog({
      req,
      businessId: buyer.businessId,
      action: buyer.isArchived ? 'BUYER_ARCHIVED' : 'BUYER_RESTORED',
      entityType: 'Buyer',
      entityId: buyer._id,
      summary: `${buyer.isArchived ? 'Archived' : 'Restored'} buyer ${buyer.companyName}`,
    });

    return res.json({ success: true, data: { buyer } });
  } catch (err) {
    return next(err);
  }
}

export async function deleteBuyer(req, res, next) {
  try {
    const buyer = await Buyer.findById(req.params.id);
    if (!buyer) {
      return res.status(404).json({ success: false, error: 'Buyer not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    const access = ctx.permissionsByBusiness.get(String(buyer.businessId));
    if (!access || (!access.isOwner && !access.permissions?.manageBuyers)) {
      return res.status(403).json({ success: false, error: 'Permission denied.' });
    }

    const linkedTxCount = await Transaction.countDocuments({ buyerId: buyer._id });
    if (linkedTxCount > 0) {
      return res.status(400).json({
        success: false,
        error:
          'This buyer has linked transactions and cannot be deleted permanently. Archive the buyer instead.',
      });
    }

    await Buyer.deleteOne({ _id: buyer._id });

    await recordAuditLog({
      req,
      businessId: buyer.businessId,
      action: 'BUYER_DELETED',
      entityType: 'Buyer',
      entityId: buyer._id,
      summary: `Deleted buyer ${buyer.companyName}`,
    });

    return res.json({ success: true, message: 'Buyer record deleted.' });
  } catch (err) {
    return next(err);
  }
}
