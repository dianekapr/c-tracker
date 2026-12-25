import { Router } from 'express';
import { createAnalyticsController } from '../controllers/analytics.controller.js';
import { validate } from '../middleware/validate.js';
import { reportsSchema } from '../validators/analytics.validator.js';

export function analyticsRoutes({ analytics, authenticate }) {
  const controller = createAnalyticsController({ analytics });
  const router = Router();

  router.get('/dashboard', authenticate, controller.dashboard);
  router.get('/reports', authenticate, validate(reportsSchema, 'query'), controller.reports);

  return router;
}
