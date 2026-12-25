import { Router } from 'express';
import healthRouter from './health.route.js';
import authRouter from './auth.route.js';
import productRouter from './product.route.js';
import orderRouter from './order.route.js';
import uploadRouter from './upload.route.js';
import returnRouter from './return.route.js';
import decisionRouter from './decision.route.js';
import recoveryRouter from './recovery.route.js';
import analyticsRouter from './analytics.route.js';

const router = Router();

router.use('/health', healthRouter);
router.use('/auth', authRouter);
router.use('/products', productRouter);
router.use('/orders', orderRouter);
router.use('/uploads', uploadRouter);
router.use('/returns', returnRouter);
router.use('/decision', decisionRouter);
router.use('/recovery', recoveryRouter);
router.use('/analytics', analyticsRouter);

export default router;
