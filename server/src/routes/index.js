import { Router } from 'express';
import healthRouter from './health.route.js';
import authRouter from './auth.route.js';
import productRouter from './product.route.js';
import orderRouter from './order.route.js';
import uploadRouter from './upload.route.js';
import returnRouter from './return.route.js';

const router = Router();

router.use('/health', healthRouter);
router.use('/auth', authRouter);
router.use('/products', productRouter);
router.use('/orders', orderRouter);
router.use('/uploads', uploadRouter);
router.use('/returns', returnRouter);

export default router;
