import { Router } from 'express';
import {
  listTransactions,
  getTransactionDetail,
  createTransaction,
  updateTransaction,
  archiveTransaction,
  deleteTransaction,
  logFollowUpReminder,
  exportCasePackPdf,
  exportAttachmentsZip,
} from '../controllers/transactionController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireBusinessAccess } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { transactionSchema, transactionUpdateSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth);

router.get('/', listTransactions);
router.post(
  '/',
  validate(transactionSchema),
  requireBusinessAccess('editTransactions', 'body'),
  createTransaction
);
router.get('/:id', getTransactionDetail);
router.put('/:id', validate(transactionUpdateSchema), updateTransaction);
router.patch('/:id/archive', archiveTransaction);
router.delete('/:id', deleteTransaction);
router.post('/:id/follow-up', logFollowUpReminder);
router.get('/:id/case-pack/pdf', exportCasePackPdf);
router.get('/:id/case-pack/attachments', exportAttachmentsZip);

export default router;
