import crypto from 'crypto';
import archiver from 'archiver';
import { Transaction, computeTransactionFinancials } from '../models/Transaction.js';
import { Buyer } from '../models/Buyer.js';
import { Business } from '../models/Business.js';
import { Document } from '../models/Document.js';
import { Payment } from '../models/Payment.js';
import { TimelineEvent } from '../models/TimelineEvent.js';
import { getAccessibleBusinessContext } from '../middleware/rbac.js';
import { evaluateDocumentChecklist } from '../services/checklistService.js';
import { buildCasePackPdfBuffer } from '../services/pdfService.js';
import { getOrCreateSubscription } from '../services/planService.js';
import { readPrivateObjectBuffer, deletePrivateObject } from '../services/storageService.js';
import { recordAuditLog } from '../services/auditService.js';

async function loadAuthorizedTransaction(txId, user, requiredPermission = null) {
  const tx = await Transaction.findById(txId);
  if (!tx) {
    const err = new Error('Transaction not found.');
    err.statusCode = 404;
    throw err;
  }

  const ctx = await getAccessibleBusinessContext(user);
  const access = ctx.permissionsByBusiness.get(String(tx.businessId));
  if (!access) {
    const err = new Error('Access denied for this transaction.');
    err.statusCode = 403;
    throw err;
  }

  if (requiredPermission && !access.isOwner && !access.permissions?.[requiredPermission]) {
    const err = new Error(`Permission denied: requires "${requiredPermission}".`);
    err.statusCode = 403;
    throw err;
  }

  return { tx, access };
}

async function generateNextTransactionCode(businessId) {
  const year = new Date().getFullYear();
  const count = await Transaction.countDocuments({ businessId });
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `MSE-${year}-${String(count + 1).padStart(4, '0')}-${suffix}`;
}

export async function listTransactions(req, res, next) {
  try {
    const ctx = await getAccessibleBusinessContext(req.user);
    const {
      businessId,
      buyerId,
      status = '',
      search = '',
      dateFrom = '',
      dateTo = '',
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 15,
    } = req.query;

    if (businessId && !ctx.businessIds.includes(businessId)) {
      return res.status(403).json({ success: false, error: 'Access denied for this business.' });
    }

    const filter = {
      businessId: { $in: businessId ? [businessId] : ctx.businessIds },
    };

    if (buyerId) filter.buyerId = buyerId;
    if (status && status !== 'ALL') {
      filter.status = status;
    } else if (!status) {
      filter.status = { $ne: 'Archived' };
    }

    if (dateFrom || dateTo) {
      filter.invoiceDate = {};
      if (dateFrom) filter.invoiceDate.$gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        filter.invoiceDate.$lte = end;
      }
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const matchingBuyers = await Buyer.find({
        businessId: filter.businessId,
        companyName: regex,
      })
        .select('_id')
        .lean();
      filter.$or = [
        { transactionCode: regex },
        { invoiceNumber: regex },
        { poNumber: regex },
        { description: regex },
        { buyerId: { $in: matchingBuyers.map((b) => b._id) } },
      ];
    }

    const sortDir = sortOrder === 'asc' ? 1 : -1;
    const allowedSorts = [
      'createdAt',
      'invoiceDate',
      'paymentDueDate',
      'invoiceAmount',
      'outstandingAmount',
      'status',
    ];
    const sortField = allowedSorts.includes(sortBy) ? sortBy : 'createdAt';

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 15));

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .populate('buyerId', 'companyName gstin contactPerson email phone')
        .populate('businessId', 'legalName tradeName')
        .sort({ [sortField]: sortDir })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Transaction.countDocuments(filter),
    ]);

    const txIds = transactions.map((t) => t._id);
    const [docs, payments] = await Promise.all([
      Document.find({ transactionId: { $in: txIds }, isDeleted: false }).lean(),
      Payment.find({ transactionId: { $in: txIds } }).lean(),
    ]);

    const docsMap = new Map();
    for (const d of docs) {
      const k = String(d.transactionId);
      if (!docsMap.has(k)) docsMap.set(k, []);
      docsMap.get(k).push(d);
    }

    const payMap = new Map();
    for (const p of payments) {
      const k = String(p.transactionId);
      if (!payMap.has(k)) payMap.set(k, []);
      payMap.get(k).push(p);
    }

    const enriched = transactions.map((t) => {
      const tDocs = docsMap.get(String(t._id)) || [];
      const tPays = payMap.get(String(t._id)) || [];
      const checklist = evaluateDocumentChecklist({
        transaction: t,
        documents: tDocs,
        payments: tPays,
      });
      return {
        ...t,
        documentCount: tDocs.length,
        completenessPercentage: checklist.completenessPercentage,
        missingDocuments: checklist.missingDocuments,
      };
    });

    return res.json({
      success: true,
      data: {
        transactions: enriched,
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

export async function getTransactionDetail(req, res, next) {
  try {
    const { tx, access } = await loadAuthorizedTransaction(
      req.params.id,
      req.user,
      'viewTransactions'
    );

    const [business, buyer, documents, payments, timeline] = await Promise.all([
      Business.findById(tx.businessId).lean(),
      Buyer.findById(tx.buyerId).lean(),
      Document.find({ transactionId: tx._id, isDeleted: false })
        .populate('uploadedBy', 'name email role')
        .sort({ createdAt: -1 })
        .lean(),
      Payment.find({ transactionId: tx._id })
        .populate('recordedBy', 'name email')
        .sort({ paymentDate: -1 })
        .lean(),
      TimelineEvent.find({ transactionId: tx._id })
        .populate('createdBy', 'name email')
        .sort({ eventDate: 1, createdAt: 1 })
        .lean(),
    ]);

    const checklist = evaluateDocumentChecklist({
      transaction: tx,
      documents,
      payments,
    });

    return res.json({
      success: true,
      data: {
        transaction: tx,
        business,
        buyer,
        documents,
        payments,
        timeline,
        checklist,
        access,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createTransaction(req, res, next) {
  try {
    const {
      businessId,
      buyerId,
      transactionCode,
      poNumber,
      invoiceNumber,
      invoiceAmount,
      paymentReceivedAmount = 0,
      invoiceDate,
      paymentDueDate,
      status,
      description,
      notes,
    } = req.body;

    const buyer = await Buyer.findOne({ _id: buyerId, businessId });
    if (!buyer) {
      return res.status(404).json({
        success: false,
        error: 'Selected buyer does not belong to this business.',
      });
    }

    const invDate = new Date(invoiceDate);
    const dueDate = new Date(paymentDueDate);
    if (dueDate < invDate) {
      return res.status(400).json({
        success: false,
        error: 'Payment due date cannot be earlier than invoice date.',
      });
    }

    const financials = computeTransactionFinancials({
      invoiceAmount,
      paymentReceivedAmount,
      paymentDueDate: dueDate,
      requestedStatus: status,
    });

    const code =
      transactionCode?.trim().toUpperCase() || (await generateNextTransactionCode(businessId));

    const tx = await Transaction.create({
      businessId,
      buyerId,
      createdBy: req.user._id,
      transactionCode: code,
      poNumber,
      invoiceNumber,
      invoiceDate: invDate,
      paymentDueDate: dueDate,
      description,
      notes,
      ...financials,
    });

    // Seed initial chronological timeline events
    const initialEvents = [
      {
        businessId,
        transactionId: tx._id,
        createdBy: req.user._id,
        eventType: 'Invoice generated',
        title: invoiceNumber
          ? `Invoice ${invoiceNumber} generated`
          : `Transaction ${code} created`,
        description: `Invoice value INR ${financials.invoiceAmount.toLocaleString('en-IN')} for ${
          buyer.companyName
        }.`,
        eventDate: invDate,
      },
      {
        businessId,
        transactionId: tx._id,
        createdBy: req.user._id,
        eventType: 'Payment due date',
        title: 'Scheduled payment due date',
        description: `Payment due from ${buyer.companyName}.`,
        eventDate: dueDate,
      },
    ];

    if (poNumber) {
      initialEvents.unshift({
        businessId,
        transactionId: tx._id,
        createdBy: req.user._id,
        eventType: 'Purchase order created',
        title: `Purchase Order ${poNumber} referenced`,
        description: `PO linked to ${buyer.companyName}.`,
        eventDate: invDate,
      });
    }

    await TimelineEvent.insertMany(initialEvents);

    if (financials.paymentReceivedAmount > 0) {
      const initialPay = await Payment.create({
        businessId,
        transactionId: tx._id,
        recordedBy: req.user._id,
        amount: financials.paymentReceivedAmount,
        paymentDate: invDate,
        method: 'Bank Transfer',
        referenceNumber: 'Initial recorded receipt',
        notes: 'Recorded at transaction creation',
      });

      await TimelineEvent.create({
        businessId,
        transactionId: tx._id,
        createdBy: req.user._id,
        eventType: 'Payment received',
        title: `Initial payment received: INR ${financials.paymentReceivedAmount.toLocaleString(
          'en-IN'
        )}`,
        description: 'Recorded on transaction creation.',
        eventDate: invDate,
        relatedPaymentId: initialPay._id,
      });
    }

    await recordAuditLog({
      req,
      businessId,
      action: 'TRANSACTION_CREATED',
      entityType: 'Transaction',
      entityId: tx._id,
      summary: `Created transaction ${tx.transactionCode} (INR ${tx.invoiceAmount})`,
    });

    const populated = await Transaction.findById(tx._id)
      .populate('buyerId', 'companyName gstin')
      .lean();

    return res.status(201).json({
      success: true,
      data: { transaction: populated },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateTransaction(req, res, next) {
  try {
    const { tx } = await loadAuthorizedTransaction(
      req.params.id,
      req.user,
      'editTransactions'
    );

    const updates = req.body;
    if (updates.buyerId) {
      const buyer = await Buyer.findOne({ _id: updates.buyerId, businessId: tx.businessId });
      if (!buyer) {
        return res.status(404).json({
          success: false,
          error: 'Selected buyer does not belong to this business.',
        });
      }
      tx.buyerId = updates.buyerId;
    }

    if (updates.poNumber !== undefined) tx.poNumber = updates.poNumber;
    if (updates.invoiceNumber !== undefined) tx.invoiceNumber = updates.invoiceNumber;
    if (updates.description !== undefined) tx.description = updates.description;
    if (updates.notes !== undefined) tx.notes = updates.notes;
    if (updates.invoiceDate) tx.invoiceDate = new Date(updates.invoiceDate);
    if (updates.paymentDueDate) tx.paymentDueDate = new Date(updates.paymentDueDate);

    if (tx.paymentDueDate < tx.invoiceDate) {
      return res.status(400).json({
        success: false,
        error: 'Payment due date cannot be earlier than invoice date.',
      });
    }

    const nextInvAmount =
      updates.invoiceAmount !== undefined ? updates.invoiceAmount : tx.invoiceAmount;

    // Sum existing payment records if any exist so manual edits don't contradict Payment ledger
    const existingPayments = await Payment.find({ transactionId: tx._id }).lean();
    const ledgerPaid = existingPayments.reduce((acc, p) => acc + Number(p.amount || 0), 0);
    const nextPaid =
      existingPayments.length > 0
        ? ledgerPaid
        : updates.paymentReceivedAmount !== undefined
        ? updates.paymentReceivedAmount
        : tx.paymentReceivedAmount;

    const financials = computeTransactionFinancials({
      invoiceAmount: nextInvAmount,
      paymentReceivedAmount: nextPaid,
      paymentDueDate: tx.paymentDueDate,
      requestedStatus: updates.status ?? tx.status,
    });

    tx.invoiceAmount = financials.invoiceAmount;
    tx.paymentReceivedAmount = financials.paymentReceivedAmount;
    tx.outstandingAmount = financials.outstandingAmount;
    tx.status = financials.status;

    await tx.save();

    await recordAuditLog({
      req,
      businessId: tx.businessId,
      action: 'TRANSACTION_UPDATED',
      entityType: 'Transaction',
      entityId: tx._id,
      summary: `Updated transaction ${tx.transactionCode}`,
    });

    return res.json({ success: true, data: { transaction: tx } });
  } catch (err) {
    return next(err);
  }
}

export async function archiveTransaction(req, res, next) {
  try {
    const { tx } = await loadAuthorizedTransaction(
      req.params.id,
      req.user,
      'editTransactions'
    );

    if (tx.status === 'Archived') {
      const financials = computeTransactionFinancials({
        invoiceAmount: tx.invoiceAmount,
        paymentReceivedAmount: tx.paymentReceivedAmount,
        paymentDueDate: tx.paymentDueDate,
        requestedStatus: 'Active',
      });
      tx.status = financials.status;
    } else {
      tx.status = 'Archived';
    }

    await tx.save();

    await recordAuditLog({
      req,
      businessId: tx.businessId,
      action: tx.status === 'Archived' ? 'TRANSACTION_ARCHIVED' : 'TRANSACTION_RESTORED',
      entityType: 'Transaction',
      entityId: tx._id,
      summary: `${tx.status === 'Archived' ? 'Archived' : 'Restored'} transaction ${tx.transactionCode}`,
    });

    return res.json({ success: true, data: { transaction: tx } });
  } catch (err) {
    return next(err);
  }
}

export async function deleteTransaction(req, res, next) {
  try {
    const { tx, access } = await loadAuthorizedTransaction(
      req.params.id,
      req.user,
      'editTransactions'
    );

    if (!access.isOwner) {
      return res.status(403).json({
        success: false,
        error: 'Only the business owner can permanently delete transactions.',
      });
    }

    const docs = await Document.find({ transactionId: tx._id }).select('+storageKey +replaceHistory');
    for (const d of docs) {
      await deletePrivateObject({ storageDriver: d.storageDriver, storageKey: d.storageKey });
      for (const prev of d.replaceHistory || []) {
        await deletePrivateObject({
          storageDriver: prev.storageDriver,
          storageKey: prev.storageKey,
        });
      }
    }

    await Promise.all([
      Document.deleteMany({ transactionId: tx._id }),
      Payment.deleteMany({ transactionId: tx._id }),
      TimelineEvent.deleteMany({ transactionId: tx._id }),
      Transaction.deleteOne({ _id: tx._id }),
    ]);

    await recordAuditLog({
      req,
      businessId: tx.businessId,
      action: 'TRANSACTION_DELETED',
      entityType: 'Transaction',
      entityId: tx._id,
      summary: `Permanently deleted transaction ${tx.transactionCode}`,
    });

    return res.json({ success: true, message: 'Transaction and related records deleted.' });
  } catch (err) {
    return next(err);
  }
}

export async function logFollowUpReminder(req, res, next) {
  try {
    const { tx } = await loadAuthorizedTransaction(
      req.params.id,
      req.user,
      'editTransactions'
    );

    const note = req.body?.note || 'Payment follow-up reminder logged by user.';
    tx.lastReminderSentAt = new Date();
    await tx.save();

    const event = await TimelineEvent.create({
      businessId: tx.businessId,
      transactionId: tx._id,
      createdBy: req.user._id,
      eventType: 'Follow-up reminder sent',
      title: 'Follow-up reminder recorded',
      description: note,
      eventDate: new Date(),
    });

    await recordAuditLog({
      req,
      businessId: tx.businessId,
      action: 'FOLLOWUP_LOGGED',
      entityType: 'Transaction',
      entityId: tx._id,
      summary: `Logged follow-up reminder for ${tx.transactionCode}`,
    });

    return res.status(201).json({ success: true, data: { event, transaction: tx } });
  } catch (err) {
    return next(err);
  }
}

export async function exportCasePackPdf(req, res, next) {
  try {
    const { tx } = await loadAuthorizedTransaction(
      req.params.id,
      req.user,
      'exportCasePack'
    );

    const [business, buyer, documents, payments, timeline] = await Promise.all([
      Business.findById(tx.businessId).lean(),
      Buyer.findById(tx.buyerId).lean(),
      Document.find({ transactionId: tx._id, isDeleted: false }).sort({ createdAt: 1 }).lean(),
      Payment.find({ transactionId: tx._id }).sort({ paymentDate: 1 }).lean(),
      TimelineEvent.find({ transactionId: tx._id }).sort({ eventDate: 1, createdAt: 1 }).lean(),
    ]);

    const checklist = evaluateDocumentChecklist({ transaction: tx, documents, payments });

    const pdfBuffer = await buildCasePackPdfBuffer({
      business,
      buyer,
      transaction: tx,
      payments,
      documents,
      timeline,
      checklist,
      generatedBy: req.user,
    });

    const sub = await getOrCreateSubscription(business.ownerId);
    sub.caseExportsThisMonth = (sub.caseExportsThisMonth || 0) + 1;
    await sub.save();

    await recordAuditLog({
      req,
      businessId: tx.businessId,
      action: 'CASE_PACK_EXPORTED',
      entityType: 'Transaction',
      entityId: tx._id,
      summary: `Exported Case Pack PDF for ${tx.transactionCode}`,
    });

    const safeFilename = `MSEReady-CasePack-${tx.transactionCode}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    return res.send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
}

export async function exportAttachmentsZip(req, res, next) {
  try {
    const { tx } = await loadAuthorizedTransaction(
      req.params.id,
      req.user,
      'exportCasePack'
    );

    const documents = await Document.find({ transactionId: tx._id, isDeleted: false })
      .select('+storageKey')
      .sort({ category: 1, createdAt: 1 })
      .lean();

    if (documents.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No documents uploaded for this transaction to bundle.',
      });
    }

    const safeZipName = `MSEReady-Attachments-${tx.transactionCode}.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeZipName}"`);

    const archive = archiver('zip', { zlib: { level: 6 } });
    archive.on('error', (err) => next(err));
    archive.pipe(res);

    for (let i = 0; i < documents.length; i++) {
      const d = documents[i];
      try {
        const buffer = await readPrivateObjectBuffer({
          storageDriver: d.storageDriver,
          storageKey: d.storageKey,
        });
        const cleanCategory = d.category.replace(/[^a-zA-Z0-9_-]/g, '_');
        archive.append(buffer, {
          name: `${String(i + 1).padStart(2, '0')}_${cleanCategory}/${d.originalFilename}`,
        });
      } catch (err) {
        archive.append(
          Buffer.from(`Unable to read stored object for ${d.originalFilename}: ${err.message}`),
          { name: `MISSING_${d.originalFilename}.txt` }
        );
      }
    }

    await recordAuditLog({
      req,
      businessId: tx.businessId,
      action: 'ATTACHMENTS_ZIP_EXPORTED',
      entityType: 'Transaction',
      entityId: tx._id,
      summary: `Exported ${documents.length} original attachments for ${tx.transactionCode}`,
    });

    await archive.finalize();
  } catch (err) {
    return next(err);
  }
}
