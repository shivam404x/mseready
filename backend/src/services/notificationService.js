import { Transaction } from '../models/Transaction.js';
import { Document } from '../models/Document.js';
import { Payment } from '../models/Payment.js';
import { Notification } from '../models/Notification.js';
import { Business } from '../models/Business.js';
import { User } from '../models/User.js';
import { evaluateDocumentChecklist } from './checklistService.js';
import { sendEmailIfConsented } from './emailService.js';

export async function generateRemindersForUser(user) {
  const prefs = user.notificationPreferences || {};
  if (prefs.inAppEnabled === false) {
    return { created: 0, skipped: true, reason: 'In-app notifications disabled by user' };
  }

  const dueSoonDays = Number(prefs.dueSoonDays || 5);
  const ownedBusinesses = await Business.find({ ownerId: user._id, isArchived: false }).lean();
  if (ownedBusinesses.length === 0) {
    return { created: 0 };
  }

  const businessIds = ownedBusinesses.map((b) => b._id);
  const transactions = await Transaction.find({
    businessId: { $in: businessIds },
    status: { $nin: ['Paid', 'Archived', 'Draft'] },
  })
    .populate('buyerId', 'companyName')
    .lean();

  const now = new Date();
  const dueSoonThreshold = new Date(now.getTime() + dueSoonDays * 24 * 60 * 60 * 1000);
  const todayKey = now.toISOString().slice(0, 10);

  let createdCount = 0;

  for (const tx of transactions) {
    const dueDate = new Date(tx.paymentDueDate);
    const buyerName = tx.buyerId?.companyName || 'Buyer';

    // 1. Overdue invoice check
    if (dueDate < now && tx.outstandingAmount > 0 && prefs.overdueAlerts !== false) {
      if (tx.status !== 'Overdue' && tx.status !== 'Partially Paid') {
        await Transaction.updateOne({ _id: tx._id }, { $set: { status: 'Overdue' } });
      }
      const dedupeKey = `overdue:${tx._id}:${todayKey}`;
      const exists = await Notification.findOne({ userId: user._id, dedupeKey }).lean();
      if (!exists) {
        const title = `Overdue Invoice: ${tx.invoiceNumber || tx.transactionCode}`;
        const message = `${buyerName} owes INR ${tx.outstandingAmount.toLocaleString(
          'en-IN'
        )} (due ${dueDate.toLocaleDateString('en-IN')}).`;
        const emailRes = await sendEmailIfConsented({
          user,
          subject: `[MSEReady] ${title}`,
          text: `${message}\n\nLog in to MSEReady to review your transaction timeline and missing documents.`,
        });
        await Notification.create({
          userId: user._id,
          businessId: tx.businessId,
          transactionId: tx._id,
          type: 'overdue_invoice',
          title,
          message,
          severity: 'critical',
          dedupeKey,
          emailAttempted: emailRes.attempted,
          emailSent: emailRes.sent,
          emailSentAt: emailRes.sent ? new Date() : undefined,
          emailSkipReason: emailRes.reason || '',
        });
        createdCount++;
      }
    }
    // 2. Upcoming due date check
    else if (dueDate >= now && dueDate <= dueSoonThreshold && tx.outstandingAmount > 0) {
      const dedupeKey = `upcoming:${tx._id}:${todayKey}`;
      const exists = await Notification.findOne({ userId: user._id, dedupeKey }).lean();
      if (!exists) {
        const title = `Upcoming Payment Due: ${tx.invoiceNumber || tx.transactionCode}`;
        const message = `INR ${tx.outstandingAmount.toLocaleString(
          'en-IN'
        )} from ${buyerName} is due on ${dueDate.toLocaleDateString('en-IN')}.`;
        const emailRes = await sendEmailIfConsented({
          user,
          subject: `[MSEReady] ${title}`,
          text: message,
        });
        await Notification.create({
          userId: user._id,
          businessId: tx.businessId,
          transactionId: tx._id,
          type: 'upcoming_due',
          title,
          message,
          severity: 'warning',
          dedupeKey,
          emailAttempted: emailRes.attempted,
          emailSent: emailRes.sent,
          emailSentAt: emailRes.sent ? new Date() : undefined,
          emailSkipReason: emailRes.reason || '',
        });
        createdCount++;
      }
    }

    // 3. Missing document checklist check
    if (prefs.missingDocAlerts !== false) {
      const [docs, payments] = await Promise.all([
        Document.find({ transactionId: tx._id, isDeleted: false }).lean(),
        Payment.find({ transactionId: tx._id }).lean(),
      ]);
      const checklist = evaluateDocumentChecklist({ transaction: tx, documents: docs, payments });
      if (checklist.missingDocuments.length > 0) {
        const dedupeKey = `missing_docs:${tx._id}:${todayKey}`;
        const exists = await Notification.findOne({ userId: user._id, dedupeKey }).lean();
        if (!exists) {
          const title = `Incomplete Records (${checklist.completenessPercentage}%): ${
            tx.invoiceNumber || tx.transactionCode
          }`;
          const message = `Missing uploaded records: ${checklist.missingDocuments.join(', ')}.`;
          await Notification.create({
            userId: user._id,
            businessId: tx.businessId,
            transactionId: tx._id,
            type: 'missing_documents',
            title,
            message,
            severity: 'info',
            dedupeKey,
            emailAttempted: false,
            emailSent: false,
            emailSkipReason: 'In-app checklist alert only',
          });
          createdCount++;
        }
      }
    }
  }

  return { created: createdCount };
}

export async function runScheduledRemindersSweep() {
  try {
    const activeUsers = await User.find({
      status: 'active',
      'notificationPreferences.inAppEnabled': { $ne: false },
    }).limit(200);

    for (const user of activeUsers) {
      await generateRemindersForUser(user);
    }
  } catch (err) {
    console.error('Reminder sweep error:', err.message);
  }
}
