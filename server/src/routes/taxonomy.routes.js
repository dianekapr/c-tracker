import { Router } from 'express';
import { createTaxonomyController } from '../controllers/taxonomy.controller.js';
import { validate } from '../middleware/validate.js';
import { eraSchema, groupSchema, idSchema, memberSchema, unitSchema } from '../validators/taxonomy.validator.js';

export function taxonomyRoutes({ taxonomy, authenticate }) {
  const controller = createTaxonomyController({ taxonomy });
  const id = validate(idSchema, 'params');
  const group = validate(groupSchema);
  const router = Router();

  router.get('/categories', authenticate, controller.categories);

  router.get('/groups', authenticate, controller.groups);
  router.post('/groups', authenticate, group, controller.createGroup);
  router.patch('/groups/:id', authenticate, id, group, controller.renameGroup);
  router.delete('/groups/:id', authenticate, id, controller.removeGroup);

  for (const [kind, schema] of [['members', memberSchema], ['eras', eraSchema], ['units', unitSchema]]) {
    const body = validate(schema);
    router.post(`/groups/:id/${kind}`, authenticate, id, body, controller[kind].create);
    router.patch(`/${kind}/:id`, authenticate, id, body, controller[kind].rename);
    router.delete(`/${kind}/:id`, authenticate, id, controller[kind].remove);
  }

  return router;
}
