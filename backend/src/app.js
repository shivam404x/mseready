import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

import publicRoutes from './routes/publicRoutes.js';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import businessRoutes from './routes/businessRoutes.js';
import buyerRoutes from './routes/buyerRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import timelineRoutes from './routes/timelineRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.clientOrigin
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (
          allowedOrigins.includes('*') ||
          allowedOrigins.includes(origin) ||
          /^https:\/\/mseready(-[a-z0-9-]+)?\.vercel\.app$/.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );

  if (!env.isTest) {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use('/api', apiRateLimiter);

  // Surface clear 503 JSON WITH CORS headers already applied if serverless DB isn't configured
  app.use((req, res, next) => {
    if (req.dbUnavailableError) {
      return res.status(503).json({
        success: false,
        error: req.dbUnavailableError,
      });
    }
    return next();
  });

  app.get('/', (_req, res) => {
    res.json({
      name: 'MSEReady API',
      tagline: 'Prepare the proof. Move the claim forward.',
      health: '/api/health',
    });
  });

  app.use('/api', publicRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/businesses', businessRoutes);
  app.use('/api/buyers', buyerRoutes);
  app.use('/api/transactions', transactionRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api/timeline', timelineRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/workspaces', workspaceRoutes);
  app.use('/api/subscriptions', subscriptionRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
