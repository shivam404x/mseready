import { User } from '../models/User.js';
import { Business } from '../models/Business.js';
import { Transaction } from '../models/Transaction.js';
import { Document } from '../models/Document.js';
import { Payment } from '../models/Payment.js';
import { AuditLog } from '../models/AuditLog.js';
import { Subscription } from '../models/Subscription.js';
import {
  env,
  isPaymentProviderConfigured,
  isS3Configured,
  isSmtpConfigured,
} from '../config/env.js';
import { getActiveStorageDriver } from '../services/storageService.js';
import { recordAuditLog } from '../services/auditService.js';

export async function getAdminOverview(req, res, next) {
  try {
    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      usersByRole,
      totalBusinesses,
      totalTransactions,
      txStatusAgg,
      docStatsAgg,
      paymentAgg,
      recentAuditLogs,
      subscriptionCounts,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ status: 'active' }),
      User.countDocuments({ status: 'suspended' }),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      Business.countDocuments({ isArchived: false }),
      Transaction.countDocuments({ status: { $ne: 'Archived' } }),
      Transaction.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$invoiceAmount' } } },
      ]),
      Document.aggregate([
        { $match: { isDeleted: false } },
        {
          $group: {
            _id: null,
            totalDocuments: { $sum: 1 },
            totalBytes: { $sum: '$sizeBytes' },
          },
        },
      ]),
      Payment.aggregate([
        { $group: { _id: null, totalCount: { $sum: 1 }, totalAmount: { $sum: '$amount' } } },
      ]),
      // Never expose private document storage keys or tokens
      AuditLog.find()
        .select('actorEmail actorRole action entityType summary createdAt')
        .sort({ createdAt: -1 })
        .limit(25)
        .lean(),
      Subscription.aggregate([{ $group: { _id: '$planCode', count: { $sum: 1 } } }]),
    ]);

    return res.json({
      success: true,
      data: {
        usageStats: {
          totalUsers,
          activeUsers,
          suspendedUsers,
          usersByRole,
          totalBusinesses,
          totalTransactions,
          transactionBreakdown: txStatusAgg,
          totalDocuments: docStatsAgg[0]?.totalDocuments || 0,
          storageBytesUsed: docStatsAgg[0]?.totalBytes || 0,
          totalPaymentsRecorded: paymentAgg[0]?.totalCount || 0,
          totalPaymentVolume: paymentAgg[0]?.totalAmount || 0,
          subscriptionBreakdown: subscriptionCounts,
        },
        platformConfig: {
          nodeEnv: env.nodeEnv,
          storageDriver: getActiveStorageDriver(),
          s3Configured: isS3Configured(),
          smtpConfigured: isSmtpConfigured(),
          paymentProviderConfigured: isPaymentProviderConfigured(),
          maxUploadSizeMb: Math.round(env.maxUploadSizeBytes / (1024 * 1024)),
          signedUrlTtlSeconds: env.signedUrlTtlSeconds,
        },
        recentAuditLogs,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAdminUsers(req, res, next) {
  try {
    const { search = '', role = '', status = '', page = 1, limit = 20 } = req.query;
    const filter = {};
    if (role && role !== 'ALL') filter.role = role;
    if (status && status !== 'ALL') filter.status = status;
    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

    // Explicitly exclude passwordHash, refreshTokens, reset/verification hashes
    const [users, total] = await Promise.all([
      User.find(filter)
        .select('name email role status isEmailVerified phone jobTitle lastLoginAt createdAt')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      User.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: {
        users,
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

export async function updateAdminUserStatus(req, res, next) {
  try {
    const { status } = req.body;
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Status must be active or suspended.' });
    }

    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        error: 'Administrators cannot suspend their own account.',
      });
    }

    const target = await User.findById(req.params.id).select(
      'name email role status isEmailVerified createdAt'
    );
    if (!target) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    target.status = status;
    if (status === 'suspended') {
      await User.updateOne({ _id: target._id }, { $set: { refreshTokens: [] } });
    }
    await target.save();

    await recordAuditLog({
      req,
      action: status === 'suspended' ? 'ADMIN_USER_SUSPENDED' : 'ADMIN_USER_ACTIVATED',
      entityType: 'User',
      entityId: target._id,
      summary: `Admin set ${target.email} status to ${status}`,
    });

    return res.json({ success: true, data: { user: target } });
  } catch (err) {
    return next(err);
  }
}

export async function exportAdminUsageReport(req, res, next) {
  try {
    const [usersCount, businessesCount, transactions] = await Promise.all([
      User.countDocuments(),
      Business.countDocuments(),
      Transaction.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalInvoiceAmount: { $sum: '$invoiceAmount' },
            totalOutstanding: { $sum: '$outstandingAmount' },
          },
        },
      ]),
    ]);

    const rows = [
      ['Metric / Transaction Status', 'Count', 'Invoice Value (INR)', 'Outstanding (INR)'].join(','),
      [`Total Users`, usersCount, 0, 0].join(','),
      [`Total Businesses`, businessesCount, 0, 0].join(','),
      ...transactions.map((t) =>
        [t._id, t.count, t.totalInvoiceAmount, t.totalOutstanding].join(',')
      ),
    ];

    await recordAuditLog({
      req,
      action: 'ADMIN_REPORT_EXPORTED',
      entityType: 'PlatformReport',
      summary: 'Admin exported aggregate platform usage report',
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="MSEReady-Platform-Report.csv"');
    return res.send(rows.join('\n'));
  } catch (err) {
    return next(err);
  }
}
