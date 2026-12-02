import { Router } from 'express';
import {
  healthCheck,
  getPublicPlans,
  submitContactInquiry,
} from '../controllers/publicController.js';
import { validate } from '../middleware/validate.js';
import { contactInquirySchema } from '../validators/schemas.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.get('/health', healthCheck);
router.get('/plans', getPublicPlans);
router.post('/contact', authRateLimiter, validate(contactInquirySchema), submitContactInquiry);

export default router;
