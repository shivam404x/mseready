import multer from 'multer';
import { env } from '../config/env.js';

const ALLOWED_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const ALLOWED_EXTS = new Set(['.pdf', '.jpg', '.jpeg', '.png']);

export function detectMagicMime(buffer) {
  if (!buffer || buffer.length < 4) return null;
  // PDF: %PDF
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return 'application/pdf';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  return null;
}

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadSizeBytes,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const extIdx = file.originalname.lastIndexOf('.');
    const ext = extIdx >= 0 ? file.originalname.slice(extIdx).toLowerCase() : '';
    const mime = (file.mimetype || '').toLowerCase();

    if (!ALLOWED_EXTS.has(ext) || !ALLOWED_MIMES.has(mime)) {
      const err = new Error('Only PDF, JPG, JPEG, and PNG files are allowed.');
      err.statusCode = 400;
      return cb(err, false);
    }
    return cb(null, true);
  },
});

export function validateUploadedFilesMagicBytes(files) {
  for (const file of files) {
    const detected = detectMagicMime(file.buffer);
    if (!detected) {
      const err = new Error(
        `File "${file.originalname}" failed signature validation. Upload a valid PDF, JPG, or PNG file.`
      );
      err.statusCode = 400;
      throw err;
    }
    const normalizedDeclared = file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype;
    if (detected !== normalizedDeclared) {
      const err = new Error(
        `File "${file.originalname}" content (${detected}) does not match declared type (${file.mimetype}).`
      );
      err.statusCode = 400;
      throw err;
    }
  }
}
