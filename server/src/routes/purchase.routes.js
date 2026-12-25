import { Router } from 'express';
import { createPurchaseController } from '../controllers/purchase.controller.js';
import { validate } from '../middleware/validate.js';
import {
  createPurchaseSchema,
  lastRateSchema,
  updatePurchaseSchema,
} from '../validators/purchase.validator.js';
import { idSchema } from '../validators/taxonomy.validator.js';

export function purchaseRoutes({ purchases, authenticate }) {
  const controller = createPurchaseController({ purchases });
  const id = validate(idSchema, 'params');
  const router = Router();

  router.get('/items/:id/purchases', authenticate, id, controller.list);
  router.post(
    '/items/:id/purchases',
    authenticate,
    id,
    validate(createPurchaseSchema),
    controller.create,
  );
  router.patch(
    '/purchases/:id',
    authenticate,
    id,
    validate(updatePurchaseSchema),
    controller.update,
  );
  router.post('/purchases/:id/void', authenticate, id, controller.void);
  router.get('/fx/last-rate', authenticate, validate(lastRateSchema, 'query'), controller.lastRate);

  return router;
}
