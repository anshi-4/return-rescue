import { Router } from 'express';
import { handleEvaluateDecision } from '../controllers/decision.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireCsrf, verifyOrigin } from '../middleware/csrf.js';

const router = Router();

router.post('/evaluate', requireAuth, verifyOrigin, requireCsrf, handleEvaluateDecision);

export default router;
