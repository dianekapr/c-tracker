import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createAuthController } from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/auth.validator.js';

export function authRoutes({ authenticate, ...options }) {
  const controller = createAuthController(options);

  // Counts failed attempts only. Held in memory: enough for a single API process.
  const loginLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } },
  });

  // Counts every attempt, so one address cannot create accounts in bulk.
  const registerLimit = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } },
  });

  const router = Router();
  router.post('/register', registerLimit, validate(registerSchema), controller.register);
  router.post('/login', loginLimit, validate(loginSchema), controller.login);
  router.get('/providers', controller.providers);
  router.get('/google', controller.googleStart);
  router.get('/google/callback', controller.googleCallback);
  router.post('/logout', controller.logout);
  router.get('/me', authenticate, controller.me);
  return router;
}
