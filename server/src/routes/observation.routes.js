import { Router } from 'express';
import { createObservationController } from '../controllers/observation.controller.js';
import { validate } from '../middleware/validate.js';
import {
  createObservationSchema,
  listingSoldSchema,
  priceStatsSchema,
  updateObservationSchema,
} from '../validators/observation.validator.js';
import { idSchema } from '../validators/taxonomy.validator.js';

export function observationRoutes({ observations, authenticate }) {
  const controller = createObservationController({ observations });
  const id = validate(idSchema, 'params');
  const router = Router();

  router.get('/items/:id/observations', authenticate, id, controller.list);
  router.post(
    '/items/:id/observations',
    authenticate,
    id,
    validate(createObservationSchema),
    controller.create,
  );
  router.patch(
    '/observations/:id',
    authenticate,
    id,
    validate(updateObservationSchema),
    controller.update,
  );
  router.post(
    '/observations/:id/sold',
    authenticate,
    id,
    validate(listingSoldSchema),
    controller.sold,
  );
  router.post('/observations/:id/removed', authenticate, id, controller.removed);
  router.post('/observations/:id/relist', authenticate, id, controller.relist);
  router.post('/observations/:id/void', authenticate, id, controller.void);
  router.get('/items/:id/valuation', authenticate, id, controller.valuation);
  router.get(
    '/items/:id/price-stats',
    authenticate,
    id,
    validate(priceStatsSchema, 'query'),
    controller.priceStats,
  );

  return router;
}
