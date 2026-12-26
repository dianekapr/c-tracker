import { Router } from 'express';
import { createWishlistController } from '../controllers/wishlist.controller.js';
import { singleImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { imageSizeSchema, imageUploadSchema } from '../validators/item.validator.js';
import { idSchema } from '../validators/taxonomy.validator.js';
import {
  acquireSchema,
  createWishlistSchema,
  listWishlistSchema,
  updateWishlistSchema,
} from '../validators/wishlist.validator.js';

export function wishlistRoutes({ wishlist, authenticate }) {
  const controller = createWishlistController({ wishlist });
  const id = validate(idSchema, 'params');
  const router = Router();

  router.get('/wishlist', authenticate, validate(listWishlistSchema, 'query'), controller.list);
  router.post('/wishlist', authenticate, validate(createWishlistSchema), controller.create);
  router.get('/wishlist/:id', authenticate, id, controller.get);
  router.patch(
    '/wishlist/:id',
    authenticate,
    id,
    validate(updateWishlistSchema),
    controller.update,
  );
  router.delete('/wishlist/:id', authenticate, id, controller.remove);
  router.post(
    '/wishlist/:id/acquire',
    authenticate,
    id,
    validate(acquireSchema),
    controller.acquire,
  );
  router.post(
    '/wishlist/:id/images',
    authenticate,
    id,
    singleImage,
    validate(imageUploadSchema),
    controller.addImage,
  );
  router.delete('/wishlist-images/:id', authenticate, id, controller.removeImage);
  router.get(
    '/wishlist-images/:id/file',
    authenticate,
    id,
    validate(imageSizeSchema, 'query'),
    controller.imageFile,
  );

  return router;
}
