import { Router } from 'express';
import { handleGetHealth } from '../controllers/health.controller.js';

const router = Router();

router.get('/', handleGetHealth);

export default router;
