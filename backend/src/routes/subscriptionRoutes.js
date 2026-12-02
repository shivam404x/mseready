import { Router } from 'express';
import {
  getSubscriptionStatus,
  requestPlanChange,
} from '../controllers/subscriptionController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', getSubscriptionStatus);
router.post('/request', requestPlanChange);

export default router;
