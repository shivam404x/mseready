import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';

const app = createApp();

export default async function handler(req, res) {
  const pathOnly = (req.url || '/').split('?')[0];
  const isPublicProbe =
    pathOnly === '/' || pathOnly === '/api/health' || pathOnly === '/api/plans';

  const hasCloudDb =
    Boolean(process.env.MONGODB_URI) && !env.mongodbUri.includes('127.0.0.1');

  if (hasCloudDb) {
    try {
      await connectDatabase();
    } catch (err) {
      console.error('[MSEReady Serverless DB Error]', err.message);
      if (!isPublicProbe) {
        return res.status(503).json({
          success: false,
          error:
            'Database connection failed. Check MONGODB_URI and MongoDB Atlas Network Access allowlist.',
        });
      }
    }
  } else if (!isPublicProbe && process.env.VERCEL === '1') {
    return res.status(503).json({
      success: false,
      error:
        'Cloud database is not configured yet. Add MONGODB_URI (MongoDB Atlas) in Vercel project environment variables.',
    });
  }

  return app(req, res);
}
