import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { searchSchema } from '../validators/lookup.validator.js';
import { idSchema } from '../validators/taxonomy.validator.js';

export function lookupRoutes({ lookup, authenticate }) {
  const router = Router();

  router.get('/lookup/artists', authenticate, validate(searchSchema, 'query'), async (req, res) => {
    const data = await lookup.search(req.valid.query.q, req.valid.query.region);
    res.json({ data, meta: { total: data.length } });
  });
  router.get('/lookup/artists/:id', authenticate, validate(idSchema, 'params'), async (req, res) => {
    res.json({ data: await lookup.artist(req.valid.params.id) });
  });
  router.get('/lookup/artists/:id/releases', authenticate, validate(idSchema, 'params'), async (req, res) => {
    const data = await lookup.releases(req.valid.params.id);
    res.json({ data, meta: { total: data.length } });
  });

  return router;
}
