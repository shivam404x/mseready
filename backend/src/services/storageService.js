import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env, isS3Configured } from '../config/env.js';

let s3Client = null;

function getS3Client() {
  if (!s3Client) {
    s3Client = new S3Client({
      region: env.s3.region || 'auto',
      endpoint: env.s3.endpoint || undefined,
      forcePathStyle: env.s3.forcePathStyle,
      credentials: {
        accessKeyId: env.s3.accessKeyId,
        secretAccessKey: env.s3.secretAccessKey,
      },
    });
  }
  return s3Client;
}

function sanitizeSegment(str) {
  return String(str || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function getActiveStorageDriver() {
  return isS3Configured() ? 's3' : 'local';
}

export async function uploadPrivateObject({
  businessId,
  transactionId,
  originalFilename,
  mimeType,
  buffer,
}) {
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const uniquePrefix = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
  const safeName = sanitizeSegment(originalFilename);
  const storageKey = `businesses/${sanitizeSegment(businessId)}/transactions/${sanitizeSegment(
    transactionId
  )}/${uniquePrefix}-${safeName}`;

  const driver = getActiveStorageDriver();

  if (driver === 's3') {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: env.s3.bucket,
        Key: storageKey,
        Body: buffer,
        ContentType: mimeType,
        ACL: 'private',
        Metadata: {
          sha256,
        },
      })
    );
  } else {
    const fullPath = path.resolve(env.localStoragePath, storageKey);
    if (!fullPath.startsWith(path.resolve(env.localStoragePath))) {
      throw new Error('Invalid storage path traversal attempt');
    }
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);
  }

  return {
    storageDriver: driver,
    storageKey,
    sha256,
  };
}

export async function readPrivateObjectBuffer({ storageDriver, storageKey }) {
  if (storageDriver === 's3') {
    const client = getS3Client();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: env.s3.bucket,
        Key: storageKey,
      })
    );
    const chunks = [];
    for await (const chunk of res.Body) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  const fullPath = path.resolve(env.localStoragePath, storageKey);
  if (!fullPath.startsWith(path.resolve(env.localStoragePath))) {
    throw new Error('Invalid storage path');
  }
  return fs.readFile(fullPath);
}

export async function deletePrivateObject({ storageDriver, storageKey }) {
  try {
    if (storageDriver === 's3') {
      const client = getS3Client();
      await client.send(
        new DeleteObjectCommand({
          Bucket: env.s3.bucket,
          Key: storageKey,
        })
      );
    } else {
      const fullPath = path.resolve(env.localStoragePath, storageKey);
      if (fullPath.startsWith(path.resolve(env.localStoragePath))) {
        await fs.unlink(fullPath).catch(() => {});
      }
    }
  } catch (err) {
    console.error('Private object delete warning:', err.message);
  }
}

export function createSignedDownloadToken({ documentId, userId, disposition = 'attachment' }) {
  const exp = Math.floor(Date.now() / 1000) + env.signedUrlTtlSeconds;
  const payload = Buffer.from(
    JSON.stringify({
      docId: String(documentId),
      uid: String(userId),
      disp: disposition === 'inline' ? 'inline' : 'attachment',
      exp,
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');

  const sig = crypto
    .createHmac('sha256', env.signedUrlSecret)
    .update(payload)
    .digest('base64url');

  return {
    token: `${payload}.${sig}`,
    expiresInSeconds: env.signedUrlTtlSeconds,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function verifySignedDownloadToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', env.signedUrlSecret)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return decoded;
}

export async function generateSignedAccessUrl({ document, userId, disposition = 'attachment' }) {
  if (document.storageDriver === 's3' && isS3Configured()) {
    const client = getS3Client();
    const safeFilename = encodeURIComponent(document.originalFilename || 'document');
    const cmd = new GetObjectCommand({
      Bucket: env.s3.bucket,
      Key: document.storageKey,
      ResponseContentDisposition: `${disposition}; filename="${safeFilename}"`,
      ResponseContentType: document.mimeType,
    });
    const url = await getSignedUrl(client, cmd, { expiresIn: env.signedUrlTtlSeconds });
    return {
      url,
      expiresInSeconds: env.signedUrlTtlSeconds,
      expiresAt: new Date(Date.now() + env.signedUrlTtlSeconds * 1000).toISOString(),
      driver: 's3',
    };
  }

  const signed = createSignedDownloadToken({
    documentId: document._id,
    userId,
    disposition,
  });

  return {
    url: `${env.appBaseUrl}/api/documents/signed/${signed.token}`,
    expiresInSeconds: signed.expiresInSeconds,
    expiresAt: signed.expiresAt,
    driver: 'local',
  };
}
