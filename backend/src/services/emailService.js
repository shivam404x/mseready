import nodemailer from 'nodemailer';
import { env, isSmtpConfigured } from '../config/env.js';

let transporter = null;

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }
  return transporter;
}

export async function sendEmailIfConsented({ user, to, subject, text, html, skipConsentCheck = false }) {
  if (!isSmtpConfigured()) {
    return {
      attempted: false,
      sent: false,
      reason: 'SMTP provider credentials are not configured on the server.',
    };
  }

  if (!skipConsentCheck) {
    const prefs = user?.notificationPreferences || {};
    if (!prefs.emailEnabled || !prefs.emailConsentGiven) {
      return {
        attempted: false,
        sent: false,
        reason: 'User has not enabled email notifications or granted explicit email consent.',
      };
    }
  }

  try {
    const mailer = getTransporter();
    const info = await mailer.sendMail({
      from: env.smtp.from,
      to: to || user?.email,
      subject,
      text,
      html,
    });
    return {
      attempted: true,
      sent: true,
      messageId: info.messageId,
      reason: '',
    };
  } catch (err) {
    return {
      attempted: true,
      sent: false,
      reason: err.message || 'Failed to deliver email via SMTP provider.',
    };
  }
}
