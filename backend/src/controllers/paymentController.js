import { Payment } from '../models/Payment.js';
import { Transaction, computeTransactionFinancials } from '../models/Transaction.js';
import { TimelineEvent } from '../models/TimelineEvent.js';
import { getAccessibleBusinessContext } from '../middleware/rbac.js';
import { recordAuditLog } from '../services/auditService.js';

async function recalculateTransactionFromPayments(tx) {
  const allPayments = await Payment.find({ transactionId: tx._id }).lean();
  const totalPaid = allPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const financials = computeTransactionFinancials({
    invoiceAmount: tx.invoiceAmount,
    paymentReceivedAmount: totalPaid,
    paymentDueDate: tx.paymentDueDate,
    requestedStatus: tx.status === 'Archived' ? 'Archived' : undefined,
  });

  tx.paymentReceivedAmount = financials.paymentReceivedAmount;
  tx.outstandingAmount = financials.outstandingAmount;
  tx.status = financials.status;
  await tx.save();
  return tx;
}

export async function listPaymentsForTransaction(req, res, next) {
  try {
    const tx = await Transaction.findById(req.params.transactionId);
    if (!tx) {
      return res.status(404).json({ success: false, error: 'Transaction not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    if (!ctx.businessIds.includes(String(tx.businessId))) {
      return res.status(403).json({ success: false, error: 'Access denied.' });
    }

    const payments = await Payment.find({ transactionId: tx._id })
      .populate('recordedBy', 'name email')
      .sort({ paymentDate: -1 })
      .lean();

    return res.json({ success: true, data: { payments, transaction: tx } });
  } catch (err) {
    return next(err);
  }
}

export async function recordPayment(req, res, next) {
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
        error: 'Permission denied to record payments for this transaction.',
      });
    }

    const amount = Math.round(Number(req.body.amount) * 100) / 100;
    const existingPayments = await Payment.find({ transactionId: tx._id }).lean();
    const currentPaid = existingPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

    if (currentPaid + amount > tx.invoiceAmount + 0.001) {
      return res.status(400).json({
        success: false,
        error: `Payment of INR ${amount.toLocaleString(
          'en-IN'
        )} exceeds remaining balance of INR ${Math.max(
          0,
          tx.invoiceAmount - currentPaid
        ).toLocaleString('en-IN')}.`,
      });
    }

    const payment = await Payment.create({
      businessId: tx.businessId,
      transactionId: tx._id,
      recordedBy: req.user._id,
      amount,
      paymentDate: new Date(req.body.paymentDate),
      method: req.body.method,
      referenceNumber: req.body.referenceNumber,
      notes: req.body.notes,
    });

    await recalculateTransactionFromPayments(tx);

    await TimelineEvent.create({
      businessId: tx.businessId,
      transactionId: tx._id,
      createdBy: req.user._id,
      eventType: 'Payment received',
      title: `Payment received: INR ${amount.toLocaleString('en-IN')} (${payment.method})`,
      description: `Ref: ${payment.referenceNumber || 'N/A'}. Remaining balance: INR ${tx.outstandingAmount.toLocaleString(
        'en-IN'
      )}.`,
      eventDate: payment.paymentDate,
      relatedPaymentId: payment._id,
    });

    await recordAuditLog({
      req,
      businessId: tx.businessId,
      action: 'PAYMENT_RECORDED',
      entityType: 'Payment',
      entityId: payment._id,
      summary: `Recorded payment of INR ${amount} on ${tx.transactionCode}`,
    });

    return res.status(201).json({
      success: true,
      data: { payment, transaction: tx },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deletePayment(req, res, next) {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({ success: false, error: 'Payment record not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    const access = ctx.permissionsByBusiness.get(String(payment.businessId));
    if (!access || (!access.isOwner && !access.permissions?.editTransactions)) {
      return res.status(403).json({ success: false, error: 'Permission denied.' });
    }

    const tx = await Transaction.findById(payment.transactionId);
    await Payment.deleteOne({ _id: payment._id });

    if (tx) {
      await recalculateTransactionFromPayments(tx);
    }

    await recordAuditLog({
      req,
      businessId: payment.businessId,
      action: 'PAYMENT_DELETED',
      entityType: 'Payment',
      entityId: payment._id,
      summary: `Removed payment entry of INR ${payment.amount}`,
    });

    return res.json({
      success: true,
      message: 'Payment entry removed and transaction balance recalculated.',
      data: { transaction: tx },
    });
  } catch (err) {
    return next(err);
  }
}
