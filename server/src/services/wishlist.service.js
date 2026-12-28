import { AppError } from '../utils/app-error.js';
import { activityProblem, unitProblem } from './activity.js';
import { checkRole, MAX_IMAGES } from './image-roles.js';

const notFound = () => new AppError(404, 'NOT_FOUND', 'Wishlist entry not found');
const alreadyAcquired = () =>
  new AppError(409, 'ALREADY_ACQUIRED', 'This entry is already in your collection');

const include = {
  category: { select: { id: true, slug: true, name: true } },
  group: { select: { id: true, name: true } },
  member: { select: { id: true, name: true } },
  unit: { select: { id: true, name: true } },
  acquiredItem: { select: { id: true, deletedAt: true } },
  images: { select: { id: true, role: true }, orderBy: { createdAt: 'asc' } },
};

function present(row) {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    activity: row.activity,
    preferredSeller: row.preferredSeller,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    category: row.category,
    group: row.group,
    member: row.member,
    unit: row.unit,
    images: row.images,
    target: row.targetAmount && {
      amount: row.targetAmount.toFixed(2),
      currency: row.targetCurrency,
      fxRate: row.targetFxRate.toFixed(8),
      amountIdr: row.targetAmountIdr.toFixed(2),
    },
    // Null once the item has been removed from the collection.
    acquiredItemId:
      row.acquiredItem && !row.acquiredItem.deletedAt ? row.acquiredItem.id : null,
  };
}

// undefined leaves the target alone; null clears it.
const targetColumns = (target) =>
  target === undefined
    ? {}
    : {
        targetAmount: target?.amount ?? null,
        targetCurrency: target?.currency ?? null,
        targetFxRate: target?.fxRate ?? null,
        targetAmountIdr: target?.amountIdr ?? null,
      };

export function createWishlistService({ db, files, items, purchases }) {
  async function findOwned(userId, id) {
    const row = await db.wishlistItem.findFirst({ where: { id, userId }, include });
    if (!row) throw notFound();
    return row;
  }

  async function checkReferences(userId, data) {
    const invalid = (field, message) =>
      new AppError(422, 'VALIDATION_FAILED', message, [{ field, message }]);
    const category = await db.category.findUnique({ where: { id: data.categoryId } });
    if (!category) throw invalid('categoryId', 'Choose a category');
    const group = await db.group.findUnique({
      where: { id: data.groupId },
      select: {
        members: { select: { id: true } },
        units: { where: { id: data.unitId ?? undefined }, select: { members: { select: { memberId: true } } } },
        isSoloist: true,
        _count: { select: { members: true } },
      },
    });
    if (!group) throw invalid('groupId', 'Choose a group');
    if (data.memberId && !group.members.some((member) => member.id === data.memberId)) {
      throw invalid('memberId', 'That member is not in this group');
    }
    const problem = activityProblem(data, group) ?? unitProblem(data, group.units);
    if (problem) throw invalid(...problem);
  }

  // Photos follow the wish when it moves to or from the photocard category.
  async function convertRoles(wishlistId, slug) {
    const images = await db.wishlistImage.findMany({ where: { wishlistId }, orderBy: { createdAt: 'asc' } });
    const has = (role) => images.some((image) => image.role === role);
    const move = (image, role) =>
      image && db.wishlistImage.update({ where: { id: image.id }, data: { role } });
    if (slug === 'photocard') {
      await move(images.find((image) => image.role === 'MAIN'), 'FRONT');
      if (!has('BACK')) await move(images.find((image) => image.role === 'ADDITIONAL'), 'BACK');
    } else {
      await move(images.find((image) => image.role === 'FRONT'), 'MAIN');
      await move(images.find((image) => image.role === 'BACK'), 'ADDITIONAL');
    }
  }

  // The wish's photos as new item images with files of their own, oldest first.
  async function copyImages(wishlistId) {
    const images = await db.wishlistImage.findMany({ where: { wishlistId }, orderBy: { createdAt: 'asc' } });
    const copies = [];
    try {
      for (const { role, storageKey, mimeType, width, height, byteSize } of images) {
        const key = await files.copy(storageKey, 'items/from-wishlist');
        if (!key) continue;
        copies.push({ role, storageKey: key, mimeType, width, height, byteSize, sortOrder: copies.length });
      }
    } catch (error) {
      await Promise.all(copies.map((copy) => files.discard(copy.storageKey)));
      throw error;
    }
    return copies;
  }

  async function findImage(userId, id) {
    const image = await db.wishlistImage.findFirst({
      where: { id, wishlistItem: { userId } },
    });
    if (!image) throw new AppError(404, 'NOT_FOUND', 'Image not found');
    return image;
  }

  return {
    async list(userId, { q, status, category, group, unit, member, page, pageSize }) {
      const contains = q && { contains: q, mode: 'insensitive' };
      const where = {
        userId,
        status,
        groupId: group,
        unitId: unit,
        memberId: member,
        category: category ? { slug: category } : undefined,
        OR: q
          ? [
              { name: contains },
              { group: { name: contains } },
              { member: { name: contains } },
              { unit: { name: contains } },
            ]
          : undefined,
      };
      const [rows, total] = await Promise.all([
        db.wishlistItem.findMany({
          where,
          include,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        db.wishlistItem.count({ where }),
      ]);
      return {
        data: rows.map(present),
        meta: { total, page, pageSize, pageCount: Math.ceil(total / pageSize) },
      };
    },
    async get(userId, id) {
      return present(await findOwned(userId, id));
    },
    async create(userId, { target, ...data }) {
      if (data.activity !== 'UNIT') data.unitId = null;
      await checkReferences(userId, data);
      // Read back separately: a create with relations runs them in parallel
      // inside its transaction, which pg is deprecating.
      const { id } = await db.wishlistItem.create({
        data: { ...data, ...targetColumns(target), userId },
        select: { id: true },
      });
      return present(await findOwned(userId, id));
    },
    async update(userId, id, { target, ...changes }) {
      const current = await findOwned(userId, id);
      if (current.status === 'ACQUIRED') throw alreadyAcquired();
      if ((changes.activity ?? current.activity) !== 'UNIT') changes.unitId = null;
      await checkReferences(userId, { ...current, ...changes });
      const { count } = await db.wishlistItem.updateMany({
        where: { id, userId, status: { not: 'ACQUIRED' } },
        data: { ...changes, ...targetColumns(target) },
      });
      if (!count) throw alreadyAcquired();
      const updated = await findOwned(userId, id);
      if (updated.category.id === current.category.id) return present(updated);
      await convertRoles(id, updated.category.slug);
      return present(await findOwned(userId, id));
    },
    // Removes the wish only. An item it became stays in the collection.
    async remove(userId, id) {
      await findOwned(userId, id);
      const images = await db.wishlistImage.findMany({ where: { wishlistId: id } });
      await db.wishlistItem.delete({ where: { id } });
      await Promise.all(images.map((image) => files.discard(image.storageKey)));
    },
    async acquire(userId, id, { purchase, ...details }) {
      const wish = await findOwned(userId, id);
      if (wish.status === 'ACQUIRED') throw alreadyAcquired();
      if (purchase) purchases.checkDate(purchase.purchasedOn);
      const data = await items.prepare(userId, {
        ...details,
        categoryId: wish.categoryId,
        groupId: wish.groupId,
        memberId: wish.memberId,
        unitId: wish.unitId,
        activity: wish.activity,
        attributes: {},
      });

      const copies = await copyImages(id);
      const move = async (tx) => {
        // Claim the entry first, so two requests cannot both create an item.
        const { count } = await tx.wishlistItem.updateMany({
          where: { id, userId, status: { not: 'ACQUIRED' } },
          data: { status: 'ACQUIRED' },
        });
        if (!count) throw alreadyAcquired();
        const created = await items.insert(tx, userId, data);
        if (purchase) await purchases.insert(tx, created.id, purchase);
        if (copies.length) {
          await tx.collectionItemImage.createMany({
            data: copies.map((copy) => ({ ...copy, itemId: created.id })),
          });
        }
        await tx.wishlistItem.update({ where: { id }, data: { acquiredItemId: created.id } });
        return created;
      };
      let item;
      try {
        item = await db.$transaction(move);
      } catch (error) {
        await Promise.all(copies.map((copy) => files.discard(copy.storageKey)));
        throw error;
      }
      return items.get(userId, item.id);
    },
    async addImage(userId, id, { buffer, role }) {
      const wish = await findOwned(userId, id);
      checkRole(wish.category.slug, role);
      const existing = await db.wishlistImage.findMany({ where: { wishlistId: id } });
      // Uploading to a single-image role replaces what is there.
      const replaced = role === 'ADDITIONAL' ? null : existing.find((image) => image.role === role);
      if (!replaced && existing.length >= MAX_IMAGES) {
        throw new AppError(409, 'TOO_MANY_IMAGES', `A wish holds ${MAX_IMAGES} images`);
      }
      const file = await files.save(`wishlist/${id}`, buffer);
      try {
        const [, image] = await db.$transaction([
          db.wishlistImage.deleteMany({ where: { id: { in: replaced ? [replaced.id] : [] } } }),
          db.wishlistImage.create({
            data: { ...file, wishlistId: id, role },
            select: { id: true, role: true },
          }),
        ]);
        if (replaced) await files.discard(replaced.storageKey);
        return image;
      } catch (error) {
        await files.discard(file.storageKey);
        throw error;
      }
    },
    async removeImage(userId, id) {
      const image = await findImage(userId, id);
      await db.wishlistImage.delete({ where: { id } });
      await files.discard(image.storageKey);
    },
    async openImage(userId, id, size) {
      const image = await findImage(userId, id);
      return files.open(image.storageKey, size);
    },
  };
}
