import { randomUUID } from 'node:crypto';
import { ImageError, processImage } from '@archive/shared/images';
import { AppError } from '../utils/app-error.js';

const MAX_IMAGES_PER_ITEM = 12;
const view = { id: true, role: true, width: true, height: true, sortOrder: true };

export function createImageService({ db, storage, items, logger }) {
  async function findOwned(userId, id) {
    const image = await db.collectionItemImage.findFirst({
      where: { id, item: { userId, deletedAt: null } },
    });
    if (!image) throw new AppError(404, 'NOT_FOUND', 'Image not found');
    return image;
  }

  // A file left behind is harmless, so a failed delete must not fail the request.
  const discard = (key) =>
    storage.remove(key).catch((error) => logger.warn({ err: error, key }, 'Image not removed'));

  function checkRole(slug, role) {
    const allowed =
      slug === 'photocard' ? ['FRONT', 'BACK', 'ADDITIONAL'] : ['MAIN', 'ADDITIONAL'];
    if (!allowed.includes(role)) {
      throw new AppError(422, 'VALIDATION_FAILED', `Use one of these roles: ${allowed.join(', ')}`);
    }
  }

  const categoryOf = async (itemId) =>
    (
      await db.collectionItem.findUnique({
        where: { id: itemId },
        select: { category: { select: { slug: true } } },
      })
    ).category.slug;

  return {
    async add(userId, itemId, { buffer, role }) {
      await items.findOwned(userId, itemId);
      checkRole(await categoryOf(itemId), role);

      const existing = await db.collectionItemImage.findMany({ where: { itemId } });
      // Uploading to a single-image role replaces what is there.
      const replaced = role === 'ADDITIONAL' ? null : existing.find((image) => image.role === role);
      if (!replaced && existing.length >= MAX_IMAGES_PER_ITEM) {
        throw new AppError(409, 'TOO_MANY_IMAGES', `An item holds ${MAX_IMAGES_PER_ITEM} images`);
      }

      let variants;
      try {
        variants = await processImage(buffer);
      } catch (error) {
        if (error instanceof ImageError) {
          throw new AppError(422, 'INVALID_IMAGE', error.message);
        }
        throw error;
      }

      // Random names: nothing from the upload reaches the file system.
      const storageKey = `items/${itemId}/${randomUUID()}`;
      try {
        for (const [size, { data }] of Object.entries(variants)) {
          await storage.write(`${storageKey}/${size}.webp`, data);
        }
        const { info } = variants.full;
        const [, image] = await db.$transaction([
          db.collectionItemImage.deleteMany({ where: { id: replaced?.id ?? randomUUID() } }),
          db.collectionItemImage.create({
            data: {
              itemId,
              role,
              storageKey,
              mimeType: 'image/webp',
              width: info.width,
              height: info.height,
              byteSize: info.size,
              sortOrder:
                replaced?.sortOrder ?? Math.max(-1, ...existing.map((i) => i.sortOrder)) + 1,
            },
            select: view,
          }),
        ]);
        if (replaced) await discard(replaced.storageKey);
        return image;
      } catch (error) {
        await discard(storageKey);
        throw error;
      }
    },
    async update(userId, id, changes) {
      const image = await findOwned(userId, id);
      if (changes.role) checkRole(await categoryOf(image.itemId), changes.role);
      try {
        return await db.collectionItemImage.update({ where: { id }, data: changes, select: view });
      } catch (error) {
        if (error.code === 'P2002') {
          throw new AppError(409, 'ROLE_TAKEN', 'Another image already has that role');
        }
        throw error;
      }
    },
    async remove(userId, id) {
      const image = await findOwned(userId, id);
      await db.collectionItemImage.delete({ where: { id } });
      await discard(image.storageKey);
    },
    async open(userId, id, size) {
      const image = await findOwned(userId, id);
      const stream = await storage.read(`${image.storageKey}/${size}.webp`);
      if (!stream) throw new AppError(404, 'NOT_FOUND', 'Image file is missing');
      return stream;
    },
  };
}
