import { Router } from 'express';
import {
  listBusinesses,
  createBusiness,
  updateBusiness,
  toggleArchiveBusiness,
  deleteBusiness,
} from '../controllers/businessController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireBusinessAccess } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { businessSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth);

router.get('/', listBusinesses);
router.post('/', validate(businessSchema), createBusiness);
router.put('/:id', requireBusinessAccess(null, 'params'), validate(businessSchema), updateBusiness);
router.patch('/:id/archive', requireBusinessAccess(null, 'params'), toggleArchiveBusiness);
router.delete('/:id', requireBusinessAccess(null, 'params'), deleteBusiness);

export default router;
