import { Router } from 'express';
import {
  handleAssessReturn,
  handleCancelReturn,
  handleCreateReturn,
  handleGetReturn,
  handleGetReturnTimeline,
  handleInterventionOutcome,
  handleListMyReturns,
  handleListSellerReturns,
  handleRespondIntervention,
  handleSellerDecision,
  handleUpdateReturnStatus,
} from '../controllers/return.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireCsrf, verifyOrigin } from '../middleware/csrf.js';
import { validateObjectIdParam } from '../validators/product.validator.js';
import {
  validateAssessReturn,
  validateCancelReturn,
  validateCreateReturn,
  validateInterventionOutcome,
  validateInterventionResponse,
  validateSellerDecision,
  validateStatusUpdate,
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

router.post(
  '/:id/interventions/:interventionId/respond',
  requireAuth,
  requireRole('BUYER'),
  verifyOrigin,
  requireCsrf,
  validateObjectIdParam('id'),
  validateObjectIdParam('interventionId'),
  validateInterventionResponse,
  handleRespondIntervention
);

router.post(
  '/:id/interventions/:interventionId/outcome',
  requireAuth,
  requireRole('BUYER'),
  verifyOrigin,
  requireCsrf,
  validateObjectIdParam('id'),
  validateObjectIdParam('interventionId'),
  validateInterventionOutcome,
  handleInterventionOutcome
);

router.post(
  '/:id/assess',
  requireAuth,
  requireRole('SELLER'),
  verifyOrigin,
  requireCsrf,
  validateObjectIdParam('id'),
  validateAssessReturn,
  handleAssessReturn
);

router.post(
  '/:id/decision',
  requireAuth,
  requireRole('SELLER'),
  verifyOrigin,
  requireCsrf,
  validateObjectIdParam('id'),
  validateSellerDecision,
  handleSellerDecision
);

router.patch(
  '/:id/status',
  requireAuth,
  requireRole('SELLER'),
  verifyOrigin,
  requireCsrf,
  validateObjectIdParam('id'),
  validateStatusUpdate,
  handleUpdateReturnStatus
);

export default router;
