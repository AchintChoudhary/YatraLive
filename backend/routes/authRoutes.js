import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  otpSendSchema,
  otpVerifySchema,
  resetPasswordSchema,
} from '../validators/authValidator.js';

const router = Router();

router.post('/register', authRateLimiter, validateBody(registerSchema), authController.register);
router.post('/login', authRateLimiter, validateBody(loginSchema), authController.login);
router.post('/refresh', authRateLimiter, authController.refresh);
router.post('/logout', authController.logout);

router.get('/me', authenticate, authController.me);
router.patch('/profile', authenticate, validateBody(updateProfileSchema), authController.updateProfile);
router.patch('/change-password', authenticate, validateBody(changePasswordSchema), authController.changePassword);

router.post('/otp/send', authRateLimiter, validateBody(otpSendSchema), authController.sendOtp);
router.post('/otp/verify', authRateLimiter, validateBody(otpVerifySchema), authController.verifyOtp);
router.post('/forgot-password', authRateLimiter, validateBody(otpSendSchema), authController.forgotPassword);
router.post('/reset-password', authRateLimiter, validateBody(resetPasswordSchema), authController.resetPassword);

export default router;
