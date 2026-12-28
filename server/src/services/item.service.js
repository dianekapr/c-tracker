import { CATEGORY_FIELDS } from '@archive/shared/categories';
import { AppError } from '../utils/app-error.js';
import { activityProblem, unitProblem } from './activity.js';
import { queryItems } from './item-query.js';

const notFound = () => new AppError(404, 'NOT_FOUND', 'Item not found');
const invalid = (field, message) =>
  new AppError(422, 'VALIDATION_FAILED', message, [{ field, message }]);

function present(row) {
  return {
    id: row.id,
    catalogNo: row.catalogNo,
    name: row.name,
    condition: row.condition,
    activity: row.activity,
    isFavorite: row.isFavorite,
    createdAt: row.createdAt,
    category: { id: row.categoryId, slug: row.categorySlug, name: row.categoryName },
    group: { id: row.groupId, name: row.groupName },
    member: row.memberId ? { id: row.memberId, name: row.memberName } : null,
    unit: row.unitId ? { id: row.unitId, name: row.unitName } : null,
    era: row.eraId ? { id: row.eraId, name: row.eraName } : null,
    coverImageId: row.coverImageId,
    frontImageId: row.frontImageId,
    backImageId: row.backImageId,
    costIdr: row.costIdr,
    acquiredOn: row.acquiredOn,
    valuation: {
      valueIdr: row.valueIdr,
      confidence: row.confidence,
      sampleSize: row.sampleSize ?? 0,
      newestSaleOn: row.newestSaleOn,
    },
  };
}

// Keeps only the fields that belong to the category, with the right types.
function cleanAttributes(slug, attributes) {
  const clean = {};
  for (const field of CATEGORY_FIELDS[slug] ?? []) {
    const value = attributes[field.key];
    if (value === undefined || value === null || value === '') continue;
    if (field.type === 'number') {
      const number = Number(value);
      if (!Number.isFinite(number) || number < 0) {
        throw invalid(`attributes.${field.key}`, `${field.label} must be a positive number`);
      }
      clean[field.key] = number;
    } else {
      clean[field.key] = String(value).trim();
    }
  }
  return clean;
}

export function createItemService({ db, today }) {
  // Checks references against the values the item will have after saving.
  async function checkReferences(userId, data) {
    const category = await db.category.findUnique({ where: { id: data.categoryId } });
    if (!category) throw invalid('categoryId', 'Choose a category');
    const group = await db.group.findUnique({
      where: { id: data.groupId },
      select: {
        members: { where: { id: data.memberId ?? undefined }, select: { id: true } },
        eras: { where: { id: data.eraId ?? undefined }, select: { id: true, memberId: true, unitId: true } },
        units: { where: { id: data.unitId ?? undefined }, select: { members: { select: { memberId: true } } } },
        isSoloist: true,
        _count: { select: { members: true } },
      },
    });
    if (!group) throw invalid('groupId', 'Choose a group');
    if (data.memberId && !group.members.length) {
      throw invalid('memberId', 'That member is not in this group');
    }
    if (data.eraId && !group.eras.length) throw invalid('eraId', 'That era is not in this group');
    const solo = data.eraId ? group.eras[0].memberId : null;
    if (solo && solo !== data.memberId) {
      throw invalid('eraId', 'That release is another member’s solo');
    }
    if (data.eraId && group.eras[0].unitId && group.eras[0].unitId !== data.unitId) {
      throw invalid('eraId', 'That release belongs to another unit');
    }
    const problem = activityProblem(data, group) ?? unitProblem(data, group.units);
    if (problem) throw invalid(...problem);
    return category;
  }

  const findOwned = async (userId, id) => {
    const item = await db.collectionItem.findFirst({ where: { id, userId, deletedAt: null } });
    if (!item) throw notFound();
    return item;
  };

  async function get(userId, id) {
    const { rows } = await queryItems(db, { userId, today: today(), filters: { id } });
    if (!rows.length) throw notFound();
    const extra = await db.collectionItem.findUnique({
      where: { id },
      select: {
        releaseName: true,
        version: true,
        itemType: true,
        notes: true,
        attributes: true,
        updatedAt: true,
        images: {
          select: { id: true, role: true, width: true, height: true, sortOrder: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });
    return { ...present(rows[0]), ...extra };
  }

  // Validates a new item. insert() then writes it inside a transaction.
  async function prepare(userId, data) {
    const filed = data.activity === 'UNIT' ? data : { ...data, unitId: null };
    const category = await checkReferences(userId, filed);
    return { ...filed, attributes: cleanAttributes(category.slug, data.attributes) };
  }

  async function insert(tx, userId, data) {
    // The update locks the user row, so catalogue numbers cannot collide.
    const { nextCatalogNo } = await tx.user.update({
      where: { id: userId },
      data: { nextCatalogNo: { increment: 1 } },
      select: { nextCatalogNo: true },
    });
    return tx.collectionItem.create({ data: { ...data, userId, catalogNo: nextCatalogNo - 1 } });
  }

  return {
    get,
    findOwned,
    prepare,
    insert,
    async list(userId, filters) {
      const { rows, total } = await queryItems(db, { userId, today: today(), filters });
      return {
        data: rows.map(present),
        meta: {
          total,
          page: filters.page,
          pageSize: filters.pageSize,
          pageCount: Math.ceil(total / filters.pageSize),
        },
      };
    },
    async create(userId, data) {
      const prepared = await prepare(userId, data);
      const item = await db.$transaction((tx) => insert(tx, userId, prepared));
      return get(userId, item.id);
    },
    async update(userId, id, changes) {
      const current = await findOwned(userId, id);
      const merged = { ...current, ...changes };
      // A unit only means something for unit activity.
      if (merged.activity !== 'UNIT') merged.unitId = null;
      const category = await checkReferences(userId, merged);
      // Purchases and observations are separate rows and are never touched here.
      const attributes = cleanAttributes(category.slug, merged.attributes);
      // Image roles differ between photocards and everything else.
      const moves =
        category.slug === 'photocard'
          ? [['MAIN', 'FRONT']]
          : [['FRONT', 'MAIN'], ['BACK', 'ADDITIONAL']];
      await db.$transaction([
        db.collectionItem.update({ where: { id }, data: { ...changes, unitId: merged.unitId, attributes } }),
        ...moves.map(([role, next]) =>
          db.collectionItemImage.updateMany({ where: { itemId: id, role }, data: { role: next } }),
        ),
      ]);
      return get(userId, id);
    },
    async remove(userId, id) {
      await findOwned(userId, id);
      await db.collectionItem.update({ where: { id }, data: { deletedAt: new Date() } });
    },
  };
}
