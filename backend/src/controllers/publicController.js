import mongoose from 'mongoose';
import { env, isSmtpConfigured, isS3Configured } from '../config/env.js';
import { AuditLog } from '../models/AuditLog.js';
import { PLAN_CATALOG } from '../models/Subscription.js';
import { sendEmailIfConsented } from '../services/emailService.js';

export function healthCheck(_req, res) {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    service: 'mseready-api',
    status: dbReady ? 'healthy' : 'degraded',
    database: dbReady ? 'connected' : 'disconnected',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
  });
}

export function getPublicPlans(_req, res) {
  res.json({
    success: true,
    data: {
      plans: Object.values(PLAN_CATALOG),
      smtpConfigured: isSmtpConfigured(),
      s3Configured: isS3Configured(),
    },
  });
}

export async function submitContactInquiry(req, res, next) {
  try {
    const { name, email, company, message } = req.body;

    await AuditLog.create({
      actorEmail: email,
      actorRole: 'visitor',
      action: 'PUBLIC_CONTACT_INQUIRY',
      entityType: 'ContactInquiry',
      summary: `Contact inquiry from ${name}${company ? ` (${company})` : ''}`,
      metadata: { name, email, company, messageLength: message.length },
      ipAddress: req.ip || '',
      userAgent: req.get('user-agent') || '',
    });

    if (isSmtpConfigured()) {
      await sendEmailIfConsented({
        user: null,
        to: env.smtp.user,
        subject: `[MSEReady Contact] Inquiry from ${name}`,
        text: `Name: ${name}\nEmail: ${email}\nCompany: ${company || 'N/A'}\n\nMessage:\n${message}`,
        skipConsentCheck: true,
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Thank you for reaching out. Your inquiry has been recorded.',
    });
  } catch (err) {
    return next(err);
  }
}
