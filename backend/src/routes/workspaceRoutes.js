import { Router } from 'express';
import {
  listWorkspaceOverview,
  inviteWorkspaceMember,
  respondToWorkspaceInvite,
  updateMembershipPermissions,
  revokeMembership,
  exportClientBusinessSummaryCsv,
} from '../controllers/workspaceController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireBusinessAccess } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  workspaceInviteSchema,
  workspacePermissionsSchema,
} from '../validators/schemas.js';

const router = Router();
router.use(requireAuth);

router.get('/', listWorkspaceOverview);
router.post(
  '/invite',
  validate(workspaceInviteSchema),
  requireBusinessAccess(null, 'body'),
  inviteWorkspaceMember
);
router.post('/invitations/:id/respond', respondToWorkspaceInvite);
router.patch(
  '/memberships/:id',
  validate(workspacePermissionsSchema),
  updateMembershipPermissions
);
router.post('/memberships/:id/revoke', revokeMembership);
router.get('/clients/:businessId/export-csv', exportClientBusinessSummaryCsv);

export default router;
