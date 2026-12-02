import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env, isSmtpConfigured } from '../config/env.js';
import { User } from '../models/User.js';
import { getOrCreateSubscription } from '../services/planService.js';
import { recordAuditLog } from '../services/auditService.js';
import { sendEmailIfConsented } from '../services/emailService.js';
import { WorkspaceMembership } from '../models/WorkspaceMembership.js';
import { runSeed } from '../utils/seed.js';

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateTokens(user) {
  const accessToken = jwt.sign(
    { sub: String(user._id), role: user.role, type: 'access' },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );

  const refreshToken = jwt.sign(
    { sub: String(user._id), type: 'refresh', jti: crypto.randomBytes(12).toString('hex') },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );

  return { accessToken, refreshToken };
}

function getRefreshExpiryDate() {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
}

export async function register(req, res, next) {
  try {
    const { name, email, password, role, phone, jobTitle } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'An account with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const rawVerifyToken = crypto.randomBytes(32).toString('hex');

    const user = await User.create({
      name,
      email,
      passwordHash,
      role: role === 'accountant' ? 'accountant' : 'business_owner',
      phone,
      jobTitle,
      isEmailVerified: false,
      emailVerificationTokenHash: hashToken(rawVerifyToken),
      emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    await getOrCreateSubscription(user._id);

    // Link any pending workspace invitations sent to this email
    await WorkspaceMembership.updateMany(
      { invitedEmail: email, userId: { $exists: false } },
      { $set: { userId: user._id } }
    );

    const { accessToken, refreshToken } = generateTokens(user);
    user.refreshTokens = [
      {
        tokenHash: hashToken(refreshToken),
        expiresAt: getRefreshExpiryDate(),
        userAgent: req.get('user-agent') || '',
        ipAddress: req.ip || '',
      },
    ];
    user.lastLoginAt = new Date();
    await user.save();

    const verifyUrl = `${env.clientOrigin}/verify-email?token=${rawVerifyToken}`;
    const emailResult = await sendEmailIfConsented({
      user,
      to: user.email,
      subject: 'Verify your MSEReady account email',
      text: `Welcome to MSEReady!\n\nVerify your email address using this link: ${verifyUrl}`,
      skipConsentCheck: true,
    });

    await recordAuditLog({
      req,
      actor: user,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user._id,
      summary: `Registered ${user.role} account`,
    });

    const responsePayload = {
      success: true,
      data: {
        user: user.toSafeJSON(),
        accessToken,
        refreshToken,
        emailVerificationSent: emailResult.sent,
      },
    };

    // Only surface verification preview token in non-production when SMTP is unconfigured
    if (!env.isProd && !isSmtpConfigured()) {
      responsePayload.data.devVerificationToken = rawVerifyToken;
    }

    return res.status(201).json(responsePayload);
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash +refreshTokens');
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password.',
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        error: 'This account has been suspended by an administrator.',
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password.',
      });
    }

    const { accessToken, refreshToken } = generateTokens(user);
    const activeTokens = (user.refreshTokens || []).filter(
      (t) => new Date(t.expiresAt) > new Date()
    );
    activeTokens.push({
      tokenHash: hashToken(refreshToken),
      expiresAt: getRefreshExpiryDate(),
      userAgent: req.get('user-agent') || '',
      ipAddress: req.ip || '',
    });
    user.refreshTokens = activeTokens.slice(-5);
    user.lastLoginAt = new Date();
    await user.save();

    await recordAuditLog({
      req,
      actor: user,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user._id,
      summary: 'User signed in',
    });

    return res.json({
      success: true,
      data: {
        user: user.toSafeJSON(),
        accessToken,
        refreshToken,
      },
    });
  } catch (err) {
    return next(err);
  }
}

const DEMO_ACCOUNTS = {
  business_owner: 'owner@mseready.in',
  accountant: 'ca@mseready.in',
  admin: 'admin@mseready.in',
};

export async function demoLogin(req, res, next) {
  try {
    if (!env.allowDemoLogin) {
      return res.status(403).json({
        success: false,
        error: 'One-click demo sign-in is disabled in this environment.',
      });
    }

    const role = req.body?.role || 'business_owner';
    const targetEmail = DEMO_ACCOUNTS[role];
    if (!targetEmail) {
      return res.status(400).json({
        success: false,
        error: 'Role must be business_owner, accountant, or admin.',
      });
    }

    let user = await User.findOne({ email: targetEmail }).select('+refreshTokens');
    if (!user) {
      await runSeed({ silent: true });
      user = await User.findOne({ email: targetEmail }).select('+refreshTokens');
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Demo profile could not be initialized.',
      });
    }

    if (user.status === 'suspended') {
      user.status = 'active';
    }

    const { accessToken, refreshToken } = generateTokens(user);
    const activeTokens = (user.refreshTokens || []).filter(
      (t) => new Date(t.expiresAt) > new Date()
    );
    activeTokens.push({
      tokenHash: hashToken(refreshToken),
      expiresAt: getRefreshExpiryDate(),
      userAgent: req.get('user-agent') || '',
      ipAddress: req.ip || '',
    });
    user.refreshTokens = activeTokens.slice(-5);
    user.lastLoginAt = new Date();
    await user.save();

    await recordAuditLog({
      req,
      actor: user,
      action: 'USER_DEMO_LOGIN',
      entityType: 'User',
      entityId: user._id,
      summary: `One-click demo sign-in as ${user.role}`,
    });

    return res.json({
      success: true,
      data: {
        user: user.toSafeJSON(),
        accessToken,
        refreshToken,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function refreshSession(req, res, next) {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) {
      return res.status(400).json({ success: false, error: 'Refresh token is required.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, env.jwtRefreshSecret);
    } catch {
      return res.status(401).json({ success: false, error: 'Invalid or expired refresh token.' });
    }

    if (decoded.type !== 'refresh') {
      return res.status(401).json({ success: false, error: 'Invalid token type.' });
    }

    const user = await User.findById(decoded.sub).select('+refreshTokens');
    if (!user || user.status === 'suspended') {
      return res.status(401).json({ success: false, error: 'Session no longer valid.' });
    }

    const incomingHash = hashToken(refreshToken);
    const matchingIndex = (user.refreshTokens || []).findIndex(
      (t) => t.tokenHash === incomingHash && new Date(t.expiresAt) > new Date()
    );

    if (matchingIndex === -1) {
      return res.status(401).json({
        success: false,
        error: 'Refresh token revoked or expired. Please log in again.',
      });
    }

    // Rotate refresh token
    const nextTokens = generateTokens(user);
    const filtered = user.refreshTokens.filter((t) => t.tokenHash !== incomingHash);
    filtered.push({
      tokenHash: hashToken(nextTokens.refreshToken),
      expiresAt: getRefreshExpiryDate(),
      userAgent: req.get('user-agent') || '',
      ipAddress: req.ip || '',
    });
    user.refreshTokens = filtered.slice(-5);
    await user.save();

    return res.json({
      success: true,
      data: {
        user: user.toSafeJSON(),
        accessToken: nextTokens.accessToken,
        refreshToken: nextTokens.refreshToken,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body || {};
    if (req.user && refreshToken) {
      const incomingHash = hashToken(refreshToken);
      await User.updateOne(
        { _id: req.user._id },
        { $pull: { refreshTokens: { tokenHash: incomingHash } } }
      );
    }
    if (req.user) {
      await recordAuditLog({
        req,
        actor: req.user,
        action: 'USER_LOGOUT',
        entityType: 'User',
        entityId: req.user._id,
        summary: 'User signed out',
      });
    }
    return res.json({ success: true, message: 'Signed out successfully.' });
  } catch (err) {
    return next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    let devResetToken = null;

    if (user && user.status === 'active') {
      const rawToken = crypto.randomBytes(32).toString('hex');
      user.passwordResetTokenHash = hashToken(rawToken);
      user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();

      const resetUrl = `${env.clientOrigin}/reset-password?token=${rawToken}`;
      await sendEmailIfConsented({
        user,
        to: user.email,
        subject: 'MSEReady Password Reset Request',
        text: `Use the following link within 60 minutes to reset your password:\n\n${resetUrl}`,
        skipConsentCheck: true,
      });

      if (!env.isProd && !isSmtpConfigured()) {
        devResetToken = rawToken;
      }
    }

    return res.json({
      success: true,
      message:
        'If an account exists for that email, password reset instructions have been processed.',
      ...(devResetToken ? { data: { devResetToken } } : {}),
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;
    const tokenHash = hashToken(token);

    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    }).select('+passwordResetTokenHash +passwordResetExpiresAt +refreshTokens');

    if (!user) {
      return res.status(400).json({
        success: false,
        error: 'Password reset token is invalid or has expired.',
      });
    }

    user.passwordHash = await bcrypt.hash(password, 12);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    user.refreshTokens = [];
    await user.save();

    await recordAuditLog({
      req,
      actor: user,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: user._id,
      summary: 'Password reset completed',
    });

    return res.json({
      success: true,
      message: 'Password reset successful. Please sign in with your new password.',
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    const token = req.query.token || req.body?.token;
    if (!token) {
      return res.status(400).json({ success: false, error: 'Verification token is required.' });
    }

    const user = await User.findOne({
      emailVerificationTokenHash: hashToken(token),
      emailVerificationExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        error: 'Verification link is invalid or has expired.',
      });
    }

    user.isEmailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    await user.save();

    return res.json({
      success: true,
      message: 'Email address verified successfully.',
      data: { user: user.toSafeJSON() },
    });
  } catch (err) {
    return next(err);
  }
}

export async function resendVerification(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    if (user.isEmailVerified) {
      return res.json({ success: true, message: 'Email is already verified.' });
    }

    const rawVerifyToken = crypto.randomBytes(32).toString('hex');
    user.emailVerificationTokenHash = hashToken(rawVerifyToken);
    user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    const verifyUrl = `${env.clientOrigin}/verify-email?token=${rawVerifyToken}`;
    const emailRes = await sendEmailIfConsented({
      user,
      to: user.email,
      subject: 'Verify your MSEReady account email',
      text: `Verify your email address using this link: ${verifyUrl}`,
      skipConsentCheck: true,
    });

    return res.json({
      success: true,
      message: emailRes.sent
        ? 'Verification email sent.'
        : 'Verification token generated (SMTP not configured on server).',
      data: {
        emailSent: emailRes.sent,
        ...(!env.isProd && !isSmtpConfigured() ? { devVerificationToken: rawVerifyToken } : {}),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res) {
  return res.json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
      smtpConfigured: isSmtpConfigured(),
    },
  });
}

export async function updateProfile(req, res, next) {
  try {
    const { name, phone, jobTitle, notificationPreferences } = req.body;
    const user = await User.findById(req.user._id);

    if (name !== undefined) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (jobTitle !== undefined) user.jobTitle = jobTitle;

    if (notificationPreferences) {
      const current = user.notificationPreferences || {};
      const nextConsent =
        notificationPreferences.emailConsentGiven !== undefined
          ? notificationPreferences.emailConsentGiven
          : current.emailConsentGiven;

      user.notificationPreferences = {
        ...current.toObject?.(),
        ...current,
        ...notificationPreferences,
        emailEnabled: nextConsent
          ? notificationPreferences.emailEnabled ?? current.emailEnabled
          : false,
        emailConsentAt:
          notificationPreferences.emailConsentGiven && !current.emailConsentGiven
            ? new Date()
            : current.emailConsentAt,
      };
    }

    await user.save();

    await recordAuditLog({
      req,
      actor: user,
      action: 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: user._id,
      summary: 'Updated account profile & preferences',
    });

    return res.json({
      success: true,
      data: { user: user.toSafeJSON() },
    });
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash +refreshTokens');
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({
        success: false,
        error: 'Current password is incorrect.',
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.refreshTokens = [];
    await user.save();

    await recordAuditLog({
      req,
      actor: user,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user._id,
      summary: 'User changed password',
    });

    return res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    return next(err);
  }
}
