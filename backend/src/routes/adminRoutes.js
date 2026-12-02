import { Router } from 'express';
import {
  getAdminOverview,
  listAdminUsers,
  updateAdminUserStatus,
  exportAdminUsageReport,
} from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/overview', getAdminOverview);
router.get('/users', listAdminUsers);
router.patch('/users/:id/status', updateAdminUserStatus);
router.get('/reports/usage-csv', exportAdminUsageReport);

export default router;
