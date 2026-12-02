import { Router } from 'express';
import {
  listBuyers,
  getBuyerDetail,
  createBuyer,
  updateBuyer,
  toggleArchiveBuyer,
  deleteBuyer,
} from '../controllers/buyerController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireBusinessAccess } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { buyerSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth);

router.get('/', listBuyers);
router.post(
  '/',
  validate(buyerSchema),
  requireBusinessAccess('manageBuyers', 'body'),
  createBuyer
);
router.get('/:id', getBuyerDetail);
router.put('/:id', validate(buyerSchema.omit({ businessId: true }).partial()), updateBuyer);
router.patch('/:id/archive', toggleArchiveBuyer);
router.delete('/:id', deleteBuyer);

export default router;
