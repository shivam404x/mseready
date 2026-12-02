import { Notification } from '../models/Notification.js';
import { generateRemindersForUser } from '../services/notificationService.js';
import { isSmtpConfigured } from '../config/env.js';

export async function listNotifications(req, res, next) {
  try {
    const { unreadOnly = 'false', page = 1, limit = 30 } = req.query;
    const filter = { userId: req.user._id };
    if (unreadOnly === 'true') filter.isRead = false;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 30));

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate('transactionId', 'transactionCode invoiceNumber status')
        .populate('businessId', 'legalName tradeName')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ userId: req.user._id, isRead: false }),
    ]);

    return res.json({
      success: true,
      data: {
        notifications,
        unreadCount,
        smtpConfigured: isSmtpConfigured(),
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

export async function markNotificationRead(req, res, next) {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    if (!notif) {
      return res.status(404).json({ success: false, error: 'Notification not found.' });
    }
    return res.json({ success: true, data: { notification: notif } });
  } catch (err) {
    return next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { userId: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    return next(err);
  }
}

export async function triggerReminderEvaluation(req, res, next) {
  try {
    const result = await generateRemindersForUser(req.user);
    return res.json({
      success: true,
      data: result,
      message:
        result.created > 0
          ? `Generated ${result.created} new reminder notification(s).`
          : 'No new reminders needed right now.',
    });
  } catch (err) {
    return next(err);
  }
}
