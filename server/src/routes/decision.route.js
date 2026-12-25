import { Router } from 'express';
import {
  handleClassifyReturn,
  handleEvaluateDecision,
  handleReviewAiAssessment,
} from '../controllers/decision.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireCsrf, verifyOrigin } from '../middleware/csrf.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.post('/evaluate', requireAuth, verifyOrigin, requireCsrf, handleEvaluateDecision);
router.post(
  '/classify',
  requireAuth,
  verifyOrigin,
  requireCsrf,
  aiRateLimiter,
  handleClassifyReturn
);
router.patch(
  '/assessments/:assessmentId/review',
  requireAuth,
  requireRole('SELLER'),
  verifyOrigin,
  requireCsrf,
  handleReviewAiAssessment
);

export default router;
