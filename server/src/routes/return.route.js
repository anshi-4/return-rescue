import { Router } from 'express';
import {
  handleCancelReturn,
  handleCreateReturn,
  handleGetReturn,
  handleGetReturnTimeline,
  handleListMyReturns,
  handleListSellerReturns,
} from '../controllers/return.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireCsrf, verifyOrigin } from '../middleware/csrf.js';
import { validateObjectIdParam } from '../validators/product.validator.js';
import {
  validateCancelReturn,
  validateCreateReturn,
} from '../validators/return.validator.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  requireRole('BUYER'),
  verifyOrigin,
  requireCsrf,
  validateCreateReturn,
  handleCreateReturn
);

router.get('/my', requireAuth, requireRole('BUYER'), handleListMyReturns);
router.get('/seller', requireAuth, requireRole('SELLER'), handleListSellerReturns);

router.get('/:id', requireAuth, validateObjectIdParam('id'), handleGetReturn);
router.get('/:id/timeline', requireAuth, validateObjectIdParam('id'), handleGetReturnTimeline);

router.post(
  '/:id/cancel',
  requireAuth,
  requireRole('BUYER'),
  verifyOrigin,
  requireCsrf,
  validateObjectIdParam('id'),
  validateCancelReturn,
  handleCancelReturn
);

export default router;
