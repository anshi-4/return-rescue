import { Router } from 'express';
import { handleUploadReturnImage } from '../controllers/upload.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireCsrf, verifyOrigin } from '../middleware/csrf.js';
import { uploadRateLimiter } from '../middleware/rateLimiter.js';
import { handleSingleImageUpload } from '../middleware/upload.js';

const router = Router();

router.post(
  '/return-image',
  requireAuth,
  requireRole('BUYER'),
  verifyOrigin,
  requireCsrf,
  uploadRateLimiter,
  handleSingleImageUpload,
  handleUploadReturnImage
);

export default router;
