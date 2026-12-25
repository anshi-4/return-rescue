import { Router } from 'express';
import {
  handleInterventions,
  handleOverview,
  handleProducts,
  handleReasons,
  handleRecovery,
  handleRiver,
} from '../controllers/analytics.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Every analytics endpoint is strictly SELLER-only and scoped to req.user._id
router.use(requireAuth, requireRole('SELLER'));

router.get('/overview', handleOverview);
router.get('/reasons', handleReasons);
router.get('/products', handleProducts);
router.get('/recovery', handleRecovery);
router.get('/interventions', handleInterventions);
router.get('/river', handleRiver);

export default router;
