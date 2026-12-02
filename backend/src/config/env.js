import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

function requireSecret(name, devFallback) {
  const val = process.env[name];
  if (val && val.length >= 16) return val;
  if (isProd) {
    throw new Error(`Missing or insecure required environment variable: ${name}`);
  }
  return devFallback;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  isTest,
  allowDemoLogin: process.env.ENABLE_DEMO_LOGIN !== 'false',
  port: Number(process.env.PORT || 5001),
  appBaseUrl: process.env.APP_BASE_URL || `http://localhost:${process.env.PORT || 5001}`,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mseready',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',

  jwtAccessSecret: requireSecret(
    'JWT_ACCESS_SECRET',
    'mseready_dev_access_secret_do_not_use_in_production_2026'
  ),
  jwtRefreshSecret: requireSecret(
    'JWT_REFRESH_SECRET',
    'mseready_dev_refresh_secret_do_not_use_in_production_2026'
  ),
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  signedUrlSecret: requireSecret(
    'SIGNED_URL_SECRET',
    'mseready_dev_signed_url_secret_do_not_use_in_production_2026'
  ),
  signedUrlTtlSeconds: Number(process.env.SIGNED_URL_TTL_SECONDS || 120),

  storageDriver: (process.env.STORAGE_DRIVER || 'local').toLowerCase(),
  localStoragePath: process.env.LOCAL_STORAGE_PATH
    ? path.resolve(__dirname, '../..', process.env.LOCAL_STORAGE_PATH)
    : process.env.VERCEL === '1'
    ? '/tmp/mseready_storage_private'
    : path.resolve(__dirname, '../..', './storage_private'),
  maxUploadSizeBytes: Number(process.env.MAX_UPLOAD_SIZE_MB || 10) * 1024 * 1024,

  s3: {
    bucket: process.env.S3_BUCKET || '',
    region: process.env.S3_REGION || 'auto',
    endpoint: process.env.S3_ENDPOINT || '',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
  },

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'MSEReady Notifications <no-reply@mseready.local>',
  },

  payment: {
    provider: process.env.PAYMENT_PROVIDER || 'none',
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  },
};

export function isS3Configured() {
  return Boolean(
    env.storageDriver === 's3' &&
      env.s3.bucket &&
      env.s3.accessKeyId &&
      env.s3.secretAccessKey
  );
}

export function isSmtpConfigured() {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
}

export function isPaymentProviderConfigured() {
  return Boolean(
    env.payment.provider !== 'none' &&
      env.payment.razorpayKeyId &&
      env.payment.razorpayKeySecret
  );
}
