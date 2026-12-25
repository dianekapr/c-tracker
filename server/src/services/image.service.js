import { randomUUID } from 'node:crypto';
import { AppError } from '../utils/app-error.js';

const MAX_IMAGES_PER_ITEM = 12;
const view = { id: true, role: true, width: true, height: true, sortOrder: true };

export function createImageService({ db, files, items }) {
  async function findOwned(userId, id) {
    const image = await db.collectionItemImage.findFirst({
      where: { id, item: { userId, deletedAt: null } },
    });
    if (!image) throw new AppError(404, 'NOT_FOUND', 'Image not found');
    return image;
  }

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

      const file = await files.save(`items/${itemId}`, buffer);
      try {
        const [, image] = await db.$transaction([
          db.collectionItemImage.deleteMany({ where: { id: replaced?.id ?? randomUUID() } }),
          db.collectionItemImage.create({
            data: {
              ...file,
              itemId,
              role,
              sortOrder:
                replaced?.sortOrder ?? Math.max(-1, ...existing.map((i) => i.sortOrder)) + 1,
            },
            select: view,
          }),
        ]);
        if (replaced) await files.discard(replaced.storageKey);
        return image;
      } catch (error) {
        await files.discard(file.storageKey);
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
      await files.discard(image.storageKey);
    },
    async open(userId, id, size) {
      const image = await findOwned(userId, id);
      return files.open(image.storageKey, size);
    },
  };
}
