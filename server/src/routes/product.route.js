import { Router } from 'express';
import {
  handleArchiveProduct,
  handleCreateProduct,
  handleGetProduct,
  handleListProducts,
  handleUpdateProduct,
} from '../controllers/product.controller.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { requireCsrf, verifyOrigin } from '../middleware/csrf.js';
import {
  validateArchiveProduct,
  validateCreateProduct,
  validateObjectIdParam,
  validateUpdateProduct,
} from '../validators/product.validator.js';

const router = Router();

router.get('/', optionalAuth, handleListProducts);
router.get('/:id', optionalAuth, validateObjectIdParam('id'), handleGetProduct);

router.post(
  '/',
  requireAuth,
  requireRole('SELLER'),
  verifyOrigin,
  requireCsrf,
  validateCreateProduct,
  handleCreateProduct
);

router.patch(
  '/:id',
  requireAuth,
  requireRole('SELLER'),
  verifyOrigin,
  requireCsrf,
  validateObjectIdParam('id'),
  validateUpdateProduct,
  handleUpdateProduct
);

router.patch(
  '/:id/archive',
  requireAuth,
  requireRole('SELLER'),
  verifyOrigin,
  requireCsrf,
  validateObjectIdParam('id'),
  validateArchiveProduct,
  handleArchiveProduct
);

export default router;
