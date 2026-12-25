import { Router } from 'express';
import {
  handleCreateDemoOrder,
  handleDemoDeliverOrder,
  handleGetOrder,
  handleListMyOrders,
  handleListSellerOrders,
} from '../controllers/order.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireCsrf, verifyOrigin } from '../middleware/csrf.js';
import { requireDemoFeatures } from '../middleware/requireDemoFeatures.js';
import {
  validateCreateDemoOrder,
  validateDemoDeliver,
} from '../validators/order.validator.js';
import { validateObjectIdParam } from '../validators/product.validator.js';

const router = Router();

router.get('/my', requireAuth, requireRole('BUYER'), handleListMyOrders);
router.get('/seller', requireAuth, requireRole('SELLER'), handleListSellerOrders);

router.post(
  '/demo',
  requireDemoFeatures,
  requireAuth,
  requireRole('BUYER'),
  verifyOrigin,
  requireCsrf,
  validateCreateDemoOrder,
  handleCreateDemoOrder
);

router.patch(
  '/:id/demo-deliver',
  requireDemoFeatures,
  requireAuth,
  verifyOrigin,
  requireCsrf,
  validateObjectIdParam('id'),
  validateDemoDeliver,
  handleDemoDeliverOrder
);

router.get(
  '/:id',
  requireAuth,
  validateObjectIdParam('id'),
  handleGetOrder
);

export default router;
