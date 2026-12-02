import { TimelineEvent, TIMELINE_EVENT_TYPES } from '../models/TimelineEvent.js';
import { Transaction } from '../models/Transaction.js';
import { getAccessibleBusinessContext } from '../middleware/rbac.js';
import { recordAuditLog } from '../services/auditService.js';

export async function listTimelineEvents(req, res, next) {
  try {
    const ctx = await getAccessibleBusinessContext(req.user);
    const { transactionId, businessId, eventType = '', page = 1, limit = 40 } = req.query;

    if (businessId && !ctx.businessIds.includes(businessId)) {
      return res.status(403).json({ success: false, error: 'Access denied for this business.' });
    }

    const filter = {
      businessId: { $in: businessId ? [businessId] : ctx.businessIds },
    };
    if (transactionId) filter.transactionId = transactionId;
    if (eventType && eventType !== 'ALL') filter.eventType = eventType;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 40));

    const [events, total] = await Promise.all([
      TimelineEvent.find(filter)
        .populate('transactionId', 'transactionCode invoiceNumber status buyerId')
        .populate('createdBy', 'name email')
        .populate('correctionHistory.editedBy', 'name email')
        .sort({ eventDate: transactionId ? 1 : -1, createdAt: transactionId ? 1 : -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      TimelineEvent.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: {
        events,
        eventTypes: TIMELINE_EVENT_TYPES,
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

export async function createTimelineEvent(req, res, next) {
  try {
    const tx = await Transaction.findById(req.params.transactionId);
    if (!tx) {
      return res.status(404).json({ success: false, error: 'Transaction not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    const access = ctx.permissionsByBusiness.get(String(tx.businessId));
    if (!access || (!access.isOwner && !access.permissions?.editTransactions)) {
      return res.status(403).json({
        success: false,
        error: 'Permission denied to add timeline events to this transaction.',
      });
    }

    const event = await TimelineEvent.create({
      businessId: tx.businessId,
      transactionId: tx._id,
      createdBy: req.user._id,
      eventType: req.body.eventType,
      title: req.body.title,
      description: req.body.description,
      eventDate: new Date(req.body.eventDate),
    });

    await recordAuditLog({
      req,
      businessId: tx.businessId,
      action: 'TIMELINE_EVENT_ADDED',
      entityType: 'TimelineEvent',
      entityId: event._id,
      summary: `Added timeline event [${event.eventType}] on ${tx.transactionCode}`,
    });

    const populated = await TimelineEvent.findById(event._id)
      .populate('createdBy', 'name email')
      .lean();

    return res.status(201).json({ success: true, data: { event: populated } });
  } catch (err) {
    return next(err);
  }
}

export async function correctTimelineEvent(req, res, next) {
  try {
    const event = await TimelineEvent.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, error: 'Timeline event not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    const access = ctx.permissionsByBusiness.get(String(event.businessId));
    if (!access || (!access.isOwner && !access.permissions?.editTransactions)) {
      return res.status(403).json({
        success: false,
        error: 'Permission denied to edit this timeline event.',
      });
    }

    // Preserve previous values in immutable correctionHistory audit trail
    event.correctionHistory.push({
      previousTitle: event.title,
      previousDescription: event.description,
      previousEventDate: event.eventDate,
      previousEventType: event.eventType,
      reason: req.body.reason,
      editedBy: req.user._id,
      editedAt: new Date(),
    });

    if (req.body.eventType) event.eventType = req.body.eventType;
    if (req.body.title) event.title = req.body.title;
    if (req.body.description !== undefined) event.description = req.body.description;
    if (req.body.eventDate) event.eventDate = new Date(req.body.eventDate);
    event.isCorrected = true;

    await event.save();

    await recordAuditLog({
      req,
      businessId: event.businessId,
      action: 'TIMELINE_EVENT_CORRECTED',
      entityType: 'TimelineEvent',
      entityId: event._id,
      summary: `Corrected timeline event (${req.body.reason})`,
    });

    const populated = await TimelineEvent.findById(event._id)
      .populate('createdBy', 'name email')
      .populate('correctionHistory.editedBy', 'name email')
      .lean();

    return res.json({ success: true, data: { event: populated } });
  } catch (err) {
    return next(err);
  }
}
