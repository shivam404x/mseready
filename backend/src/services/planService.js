import { PLAN_CATALOG, Subscription } from '../models/Subscription.js';
import { Transaction } from '../models/Transaction.js';
import { Document } from '../models/Document.js';
import { Business } from '../models/Business.js';
import { isPaymentProviderConfigured } from '../config/env.js';

export async function getOrCreateSubscription(userId) {
  let sub = await Subscription.findOne({ userId });
  if (!sub) {
    sub = await Subscription.create({
      userId,
      planCode: 'free_starter',
      status: 'active',
    });
  }
  return sub;
}

export async function getSubscriptionWithUsage(userId) {
  const sub = await getOrCreateSubscription(userId);
  const plan = PLAN_CATALOG[sub.planCode] || PLAN_CATALOG.free_starter;

  const ownedBusinesses = await Business.find({ ownerId: userId, isArchived: false }).select('_id');
  const businessIds = ownedBusinesses.map((b) => b._id);

  const [transactionCount, storageAgg] = await Promise.all([
    Transaction.countDocuments({ businessId: { $in: businessIds }, status: { $ne: 'Archived' } }),
    Document.aggregate([
      { $match: { businessId: { $in: businessIds }, isDeleted: false } },
      { $group: { _id: null, totalBytes: { $sum: '$sizeBytes' } } },
    ]),
  ]);

  const storageBytesUsed = storageAgg[0]?.totalBytes || 0;

  // Reset monthly counter if month changed
  const now = new Date();
  const resetAt = new Date(sub.usageResetAt || sub.createdAt);
  if (
    resetAt.getUTCFullYear() !== now.getUTCFullYear() ||
    resetAt.getUTCMonth() !== now.getUTCMonth()
  ) {
    sub.caseExportsThisMonth = 0;
    sub.usageResetAt = now;
    await sub.save();
  }

  return {
    subscription: sub,
    plan,
    catalog: Object.values(PLAN_CATALOG),
    paymentProviderConfigured: isPaymentProviderConfigured(),
    usage: {
      businessesUsed: businessIds.length,
      transactionsUsed: transactionCount,
      storageBytesUsed,
      caseExportsThisMonth: sub.caseExportsThisMonth,
    },
  };
}
