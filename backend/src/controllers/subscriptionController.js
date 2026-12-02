import { PLAN_CATALOG } from '../models/Subscription.js';
import { getOrCreateSubscription, getSubscriptionWithUsage } from '../services/planService.js';
import { isPaymentProviderConfigured } from '../config/env.js';
import { recordAuditLog } from '../services/auditService.js';

export async function getSubscriptionStatus(req, res, next) {
  try {
    const info = await getSubscriptionWithUsage(req.user._id);
    return res.json({ success: true, data: info });
  } catch (err) {
    return next(err);
  }
}

export async function requestPlanChange(req, res, next) {
  try {
    const { planCode, notes = '' } = req.body;
    if (!PLAN_CATALOG[planCode]) {
      return res.status(400).json({ success: false, error: 'Invalid subscription plan code.' });
    }

    const sub = await getOrCreateSubscription(req.user._id);

    if (planCode === 'free_starter') {
      sub.planCode = 'free_starter';
      sub.requestedPlanCode = '';
      sub.status = 'active';
      sub.notes = notes;
      await sub.save();

      await recordAuditLog({
        req,
        action: 'SUBSCRIPTION_SWITCHED_FREE',
        entityType: 'Subscription',
        entityId: sub._id,
        summary: 'Switched to Free Starter plan',
      });

      const info = await getSubscriptionWithUsage(req.user._id);
      return res.json({
        success: true,
        message: 'Switched to Free Starter plan.',
        data: info,
      });
    }

    // IMPORTANT: Never pretend a paid subscription is active without a real payment provider
    const providerConfigured = isPaymentProviderConfigured();
    if (!providerConfigured) {
      sub.requestedPlanCode = planCode;
      sub.status =
        planCode === 'professional_workspace'
          ? 'pending_sales_validation'
          : 'pending_payment_provider';
      sub.notes = notes;
      await sub.save();

      await recordAuditLog({
        req,
        action: 'SUBSCRIPTION_UPGRADE_REQUESTED',
        entityType: 'Subscription',
        entityId: sub._id,
        summary: `Requested ${planCode} (payment provider not configured)`,
      });

      const info = await getSubscriptionWithUsage(req.user._id);
      return res.json({
        success: true,
        message:
          planCode === 'professional_workspace'
            ? 'Professional Workspace inquiry recorded. Custom pricing is finalized after onboarding validation.'
            : 'Plan upgrade intent recorded. Paid activation requires configuring a live payment provider (e.g., Razorpay keys) in server environment variables.',
        data: info,
      });
    }

    // If a live payment provider is configured, return checkout readiness metadata
    sub.requestedPlanCode = planCode;
    sub.status = 'pending_payment_provider';
    await sub.save();
    const info = await getSubscriptionWithUsage(req.user._id);
    return res.json({
      success: true,
      message: 'Payment provider checkout initialized.',
      data: info,
    });
  } catch (err) {
    return next(err);
  }
}
