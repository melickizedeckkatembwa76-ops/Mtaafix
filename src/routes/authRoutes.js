import { Router } from 'express';
import { register, login, adminLogin, getMe } from '../controllers/authController.js';
import { validate } from '../middleware/validationMiddleware.js';
import { registerSchema, loginSchema, adminLoginSchema } from '../validators/authValidators.js';
import { authLimiter } from '../middleware/rateLimiterMiddleware.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/admin/login', authLimiter, validate(adminLoginSchema), adminLogin);
router.get('/me', authenticate, getMe);

export default router;
