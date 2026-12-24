import { Router } from 'express';
import { createTaxonomyController } from '../controllers/taxonomy.controller.js';
import { validate } from '../middleware/validate.js';
import { idSchema, nameSchema } from '../validators/taxonomy.validator.js';

export function taxonomyRoutes({ taxonomy, authenticate }) {
  const controller = createTaxonomyController({ taxonomy });
  const id = validate(idSchema, 'params');
  const name = validate(nameSchema);
  const router = Router();

  router.get('/categories', authenticate, controller.categories);

  router.get('/groups', authenticate, controller.groups);
  router.post('/groups', authenticate, name, controller.createGroup);
  router.patch('/groups/:id', authenticate, id, name, controller.renameGroup);
  router.delete('/groups/:id', authenticate, id, controller.removeGroup);

  for (const kind of ['members', 'eras']) {
    router.post(`/groups/:id/${kind}`, authenticate, id, name, controller[kind].create);
    router.patch(`/${kind}/:id`, authenticate, id, name, controller[kind].rename);
    router.delete(`/${kind}/:id`, authenticate, id, controller[kind].remove);
  }

  return router;
}
