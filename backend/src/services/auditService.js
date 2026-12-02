import { AuditLog } from '../models/AuditLog.js';

export async function recordAuditLog({
  req,
  actor,
  businessId = null,
  action,
  entityType,
  entityId = '',
  summary = '',
  metadata = {},
}) {
  try {
    const actorUser = actor || req?.user;
    await AuditLog.create({
      actorId: actorUser?._id || actorUser?.id || undefined,
      actorEmail: actorUser?.email || '',
      actorRole: actorUser?.role || '',
      businessId: businessId || undefined,
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      summary,
      metadata,
      ipAddress: req?.ip || req?.socket?.remoteAddress || '',
      userAgent: req?.get?.('user-agent') || '',
    });
  } catch (err) {
    // Audit log failures should not crash primary business flow, but must be logged
    console.error('AuditLog write error:', err.message);
  }
}
