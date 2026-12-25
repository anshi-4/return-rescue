import { Router } from 'express';
import {
  handleCreateRecovery,
  handleListRecovery,
  handleRecoverySummary,
  handleUpdateRecoveryStatus,
} from '../controllers/recovery.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireCsrf, verifyOrigin } from '../middleware/csrf.js';
import { validateObjectIdParam } from '../validators/product.validator.js';
import {
  validateCreateRecovery,
  validateUpdateRecoveryStatus,
} from '../validators/recovery.validator.js';

const router = Router();

router.get('/summary', requireAuth, requireRole('SELLER'), handleRecoverySummary);
router.get('/', requireAuth, requireRole('SELLER'), handleListRecovery);

router.post(
  '/',
  requireAuth,
  requireRole('SELLER'),
  verifyOrigin,
  requireCsrf,
  validateCreateRecovery,
  handleCreateRecovery
);

router.patch(
  '/:id/status',
  requireAuth,
  requireRole('SELLER'),
  verifyOrigin,
  requireCsrf,
  validateObjectIdParam('id'),
  validateUpdateRecoveryStatus,
  handleUpdateRecoveryStatus
);

export default router;
