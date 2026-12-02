import { Router } from 'express';
import {
  listDocuments,
  uploadDocuments,
  updateDocumentMetadata,
  replaceDocumentFile,
  deleteDocument,
  getSignedDocumentAccessUrl,
  serveSignedLocalDocument,
} from '../controllers/documentController.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { documentUpdateSchema } from '../validators/schemas.js';

const router = Router();

// Short-lived HMAC-signed private download endpoint (validates signed token + expiry)
router.get('/signed/:token', serveSignedLocalDocument);

router.use(requireAuth);
router.get('/', listDocuments);
router.post('/upload', uploadMiddleware.array('files', 10), uploadDocuments);
router.patch('/:id', validate(documentUpdateSchema), updateDocumentMetadata);
router.post('/:id/replace', uploadMiddleware.single('file'), replaceDocumentFile);
router.delete('/:id', deleteDocument);
router.get('/:id/signed-url', getSignedDocumentAccessUrl);

export default router;
