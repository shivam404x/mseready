import { Router } from 'express';
import {
  listPaymentsForTransaction,
  recordPayment,
  deletePayment,
} from '../controllers/paymentController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { paymentSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth);

router.get('/transaction/:transactionId', listPaymentsForTransaction);
router.post('/transaction/:transactionId', validate(paymentSchema), recordPayment);
router.delete('/:id', deletePayment);

export default router;
