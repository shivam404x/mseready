import { Router } from 'express';
import {
  listTimelineEvents,
  createTimelineEvent,
  correctTimelineEvent,
} from '../controllers/timelineController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { timelineCreateSchema, timelineUpdateSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth);

router.get('/', listTimelineEvents);
router.post(
  '/transaction/:transactionId',
  validate(timelineCreateSchema),
  createTimelineEvent
);
router.patch('/:id', validate(timelineUpdateSchema), correctTimelineEvent);

export default router;
