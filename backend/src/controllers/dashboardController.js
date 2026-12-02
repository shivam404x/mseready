import { Transaction } from '../models/Transaction.js';
import { Document } from '../models/Document.js';
import { Payment } from '../models/Payment.js';
import { TimelineEvent } from '../models/TimelineEvent.js';
import { Buyer } from '../models/Buyer.js';
import { getAccessibleBusinessContext } from '../middleware/rbac.js';
import { evaluateDocumentChecklist } from '../services/checklistService.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const ctx = await getAccessibleBusinessContext(req.user);
    const {
      businessId,
      status = '',
      search = '',
      dateFrom = '',
      dateTo = '',
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 8,
    } = req.query;

    if (businessId && !ctx.businessIds.includes(businessId)) {
      return res.status(403).json({ success: false, error: 'Access denied for this business.' });
    }

    const targetBusinessIds = businessId ? [businessId] : ctx.businessIds;

    const baseMatch = { businessId: { $in: targetBusinessIds } };
    if (dateFrom || dateTo) {
      baseMatch.invoiceDate = {};
      if (dateFrom) baseMatch.invoiceDate.$gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        baseMatch.invoiceDate.$lte = end;
      }
    }

    // Fetch all matching transactions (excluding Archived from KPI sums unless filtered)
    const allTransactions = await Transaction.find(baseMatch)
      .populate('buyerId', 'companyName gstin')
      .populate('businessId', 'legalName tradeName')
      .lean();

    const activeSet = allTransactions.filter((t) => t.status !== 'Archived');
    const txIds = activeSet.map((t) => t._id);

    const [docs, payments, recentActivity] = await Promise.all([
      Document.find({ transactionId: { $in: txIds }, isDeleted: false }).lean(),
      Payment.find({ transactionId: { $in: txIds } }).lean(),
      TimelineEvent.find({ businessId: { $in: targetBusinessIds } })
        .populate('transactionId', 'transactionCode invoiceNumber')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
    ]);

    const docsByTx = new Map();
    for (const d of docs) {
      const k = String(d.transactionId);
      if (!docsByTx.has(k)) docsByTx.set(k, []);
      docsByTx.get(k).push(d);
    }

    const paymentsByTx = new Map();
    for (const p of payments) {
      const k = String(p.transactionId);
      if (!paymentsByTx.has(k)) paymentsByTx.set(k, []);
      paymentsByTx.get(k).push(p);
    }

    const now = new Date();
    let totalInvoiceValue = 0;
    let totalOutstandingAmount = 0;
    let totalReceivedAmount = 0;
    let pendingPaymentsCount = 0;
    let overdueInvoicesCount = 0;
    let incompleteRecordsCount = 0;

    const statusCounts = {
      Draft: 0,
      Active: 0,
      'Partially Paid': 0,
      Paid: 0,
      Overdue: 0,
      Archived: 0,
    };

    const enrichedAll = allTransactions.map((t) => {
      statusCounts[t.status] = (statusCounts[t.status] || 0) + 1;
      const tDocs = docsByTx.get(String(t._id)) || [];
      const tPays = paymentsByTx.get(String(t._id)) || [];
      const checklist = evaluateDocumentChecklist({
        transaction: t,
        documents: tDocs,
        payments: tPays,
      });

      const isOverdueByDate =
        t.status !== 'Paid' &&
        t.status !== 'Archived' &&
        t.status !== 'Draft' &&
        t.outstandingAmount > 0 &&
        new Date(t.paymentDueDate) < now;

      if (t.status !== 'Archived') {
        totalInvoiceValue += Number(t.invoiceAmount || 0);
        totalOutstandingAmount += Number(t.outstandingAmount || 0);
        totalReceivedAmount += Number(t.paymentReceivedAmount || 0);

        if (t.outstandingAmount > 0 && t.status !== 'Draft') {
          pendingPaymentsCount++;
        }
        if (t.status === 'Overdue' || isOverdueByDate) {
          overdueInvoicesCount++;
        }
        if (checklist.completenessPercentage < 100) {
          incompleteRecordsCount++;
        }
      }

      return {
        ...t,
        completenessPercentage: checklist.completenessPercentage,
        missingDocumentsCount: checklist.missingDocuments.length,
        documentCount: tDocs.length,
        isOverdueByDate,
      };
    });

    // Apply search + status filter for the dashboard table
    let filtered = enrichedAll;
    if (status && status !== 'ALL') {
      filtered = filtered.filter((t) => t.status === status);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(
        (t) =>
          t.transactionCode?.toLowerCase().includes(q) ||
          t.invoiceNumber?.toLowerCase().includes(q) ||
          t.poNumber?.toLowerCase().includes(q) ||
          t.buyerId?.companyName?.toLowerCase().includes(q)
      );
    }

    // Sort
    const dir = sortOrder === 'asc' ? 1 : -1;
    filtered.sort((a, b) => {
      if (sortBy === 'invoiceAmount') return (a.invoiceAmount - b.invoiceAmount) * dir;
      if (sortBy === 'outstandingAmount') return (a.outstandingAmount - b.outstandingAmount) * dir;
      if (sortBy === 'paymentDueDate') {
        return (new Date(a.paymentDueDate) - new Date(b.paymentDueDate)) * dir;
      }
      if (sortBy === 'completenessPercentage') {
        return (a.completenessPercentage - b.completenessPercentage) * dir;
      }
      return (new Date(a.createdAt) - new Date(b.createdAt)) * dir;
    });

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 8));
    const paginatedTransactions = filtered.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    // Upcoming due dates (next 14 days, unpaid)
    const fourteenDaysOut = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const upcomingDueDates = enrichedAll
      .filter(
        (t) =>
          t.status !== 'Paid' &&
          t.status !== 'Archived' &&
          t.status !== 'Draft' &&
          t.outstandingAmount > 0 &&
          new Date(t.paymentDueDate) <= fourteenDaysOut
      )
      .sort((a, b) => new Date(a.paymentDueDate) - new Date(b.paymentDueDate))
      .slice(0, 6);

    const totalDocumentsUploaded = await Document.countDocuments({
      businessId: { $in: targetBusinessIds },
      isDeleted: false,
    });
    const totalBuyers = await Buyer.countDocuments({
      businessId: { $in: targetBusinessIds },
      isArchived: false,
    });

    return res.json({
      success: true,
      data: {
        kpis: {
          totalTransactions: activeSet.length,
          pendingPaymentsCount,
          pendingPaymentsAmount: Math.round(totalOutstandingAmount * 100) / 100,
          overdueInvoicesCount,
          totalInvoiceValue: Math.round(totalInvoiceValue * 100) / 100,
          totalReceivedAmount: Math.round(totalReceivedAmount * 100) / 100,
          documentsUploaded: totalDocumentsUploaded,
          incompleteDocumentRecords: incompleteRecordsCount,
          totalBuyers,
        },
        statusBreakdown: Object.entries(statusCounts).map(([name, count]) => ({
          name,
          count,
        })),
        recentTransactions: paginatedTransactions,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: filtered.length,
          totalPages: Math.ceil(filtered.length / limitNum) || 1,
        },
        recentActivity,
        upcomingDueDates,
      },
    });
  } catch (err) {
    return next(err);
  }
}
