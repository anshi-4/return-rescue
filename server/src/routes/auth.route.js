import { Router } from 'express';
import {
  handleGetMe,
  handleLogin,
  handleLogout,
  handleRegister,
  handleUpdateMe,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireCsrf, verifyOrigin } from '../middleware/csrf.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import {
  validateLogin,
  validateRegister,
  validateUpdateProfile,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', authRateLimiter, verifyOrigin, validateRegister, handleRegister);
router.post('/login', authRateLimiter, verifyOrigin, validateLogin, handleLogin);
router.get('/me', requireAuth, handleGetMe);
router.patch('/me', requireAuth, verifyOrigin, requireCsrf, validateUpdateProfile, handleUpdateMe);
router.post('/logout', requireAuth, verifyOrigin, requireCsrf, handleLogout);

export default router;
