import { Router } from 'express';
import { createItemController } from '../controllers/item.controller.js';
import { singleImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  createItemSchema,
  imageSizeSchema,
  imageUpdateSchema,
  imageUploadSchema,
  listItemsSchema,
  updateItemSchema,
} from '../validators/item.validator.js';
import { idSchema } from '../validators/taxonomy.validator.js';

export function itemRoutes({ items, images, authenticate }) {
  const controller = createItemController({ items, images });
  const id = validate(idSchema, 'params');
  const router = Router();

  router.get('/items', authenticate, validate(listItemsSchema, 'query'), controller.list);
  router.post('/items', authenticate, validate(createItemSchema), controller.create);
  router.get('/items/:id', authenticate, id, controller.get);
  router.patch('/items/:id', authenticate, id, validate(updateItemSchema), controller.update);
  router.delete('/items/:id', authenticate, id, controller.remove);

  // Authentication runs before the upload is read into memory.
  router.post(
    '/items/:id/images',
    authenticate,
    id,
    singleImage,
    validate(imageUploadSchema),
    controller.addImage,
  );
  router.patch('/images/:id', authenticate, id, validate(imageUpdateSchema), controller.updateImage);
  router.delete('/images/:id', authenticate, id, controller.removeImage);
  router.get(
    '/images/:id/file',
    authenticate,
    id,
    validate(imageSizeSchema, 'query'),
    controller.imageFile,
  );

  return router;
}
