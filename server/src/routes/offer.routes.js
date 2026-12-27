import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { createOfferSchema, updateOfferSchema } from '../validators/offer.validator.js';
import { idSchema } from '../validators/taxonomy.validator.js';

export function offerRoutes({ offers, authenticate }) {
  const id = validate(idSchema, 'params');
  const router = Router();

  router.get('/wishlist/:id/offers', authenticate, id, async (req, res) => {
    res.json({ data: await offers.list(req.user.id, req.valid.params.id) });
  });
  router.post('/wishlist/:id/offers', authenticate, id, validate(createOfferSchema), async (req, res) => {
    const data = await offers.create(req.user.id, req.valid.params.id, req.valid.body);
    res.status(201).json({ data });
  });
  router.patch('/wishlist-offers/:id', authenticate, id, validate(updateOfferSchema), async (req, res) => {
    res.json({ data: await offers.update(req.user.id, req.valid.params.id, req.valid.body) });
  });
  router.delete('/wishlist-offers/:id', authenticate, id, async (req, res) => {
    await offers.remove(req.user.id, req.valid.params.id);
    res.status(204).end();
  });

  return router;
}
