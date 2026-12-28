import { CATEGORY_FIELDS } from '@archive/shared/categories';
import { AppError } from '../utils/app-error.js';

const notFound = () => new AppError(404, 'NOT_FOUND', 'Resource not found');
const inUse = () => new AppError(409, 'IN_USE', 'It is in use, so it cannot be deleted');
const byName = { orderBy: { name: 'asc' } };
const groupFields = { id: true, name: true, mbid: true, isSoloist: true };
const FIELDS = {
  member: { id: true, name: true, mbid: true },
  era: { id: true, name: true, memberId: true, unitId: true },
};

// Turn database constraint errors into answers the client can act on.
async function guard(query) {
  try {
    return await query;
  } catch (error) {
    if (error.code === 'P2002') {
      throw new AppError(409, 'ALREADY_EXISTS', 'That name is already in use');
    }
    if (error.code === 'P2003' || error.code === 'P2014') throw inUse();
    if (error.code === 'P2025') throw notFound();
    throw error;
  }
}

// Who added an entry stays private: callers only learn whether they may edit it.
const shown = ({ createdById, ...entry }, userId) => ({ ...entry, canEdit: createdById === userId });
const owned = (fields) => ({ ...fields, createdById: true });
const unitFields = { id: true, name: true, mbid: true, members: { select: { memberId: true } } };
const shownUnit = ({ members, ...unit }, userId) => ({
  ...shown(unit, userId),
  memberIds: members.map((entry) => entry.memberId),
});

// Groups, members and eras are one catalog shared by every account. Anyone may
// add to it; only the account that added an entry may rename or delete it.
export function createTaxonomyService({ db, cache }) {
  async function findGroup(id) {
    const group = await db.group.findUnique({ where: { id }, select: { id: true } });
    if (!group) throw notFound();
    return group;
  }

  async function editable(model, userId, id) {
    const row = await db[model].findUnique({ where: { id } });
    if (!row) throw notFound();
    if (row.createdById !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'Only the account that added this can change it');
    }
    return row;
  }

  // Other accounts' cached figures may show the old name.
  const changed = () => cache?.invalidate('catalog');

  async function rename(model, userId, id, data, select) {
    const row = await guard(db[model].update({ where: { id }, data, select: owned(select) }));
    await changed();
    return shown(row, userId);
  }

  async function checkMembers(groupId, ids) {
    const found = await db.member.count({ where: { id: { in: ids }, groupId } });
    if (found !== ids.length) {
      throw new AppError(422, 'VALIDATION_FAILED', 'That member is not in this group');
    }
  }

  const units = {
    async create(userId, groupId, { memberIds = [], ...data }) {
      await findGroup(groupId);
      const ids = [...new Set(memberIds)];
      await checkMembers(groupId, ids);
      // Read back separately, as pg is deprecating parallel queries in one transaction.
      const { id } = await guard(
        db.unit.create({
          data: { ...data, groupId, createdById: userId, members: { create: ids.map((memberId) => ({ memberId })) } },
          select: { id: true },
        }),
      );
      return shownUnit(await db.unit.findUnique({ where: { id }, select: owned(unitFields) }), userId);
    },
    async rename(userId, id, { memberIds, ...data }) {
      const row = await editable('unit', userId, id);
      const ids = memberIds && [...new Set(memberIds)];
      if (ids) await checkMembers(row.groupId, ids);
      await guard(
        db.$transaction(async (tx) => {
          await tx.unit.update({ where: { id }, data });
          if (!ids) return;
          await tx.unitMember.deleteMany({ where: { unitId: id } });
          await tx.unitMember.createMany({ data: ids.map((memberId) => ({ unitId: id, memberId })) });
        }),
      );
      await changed();
      return shownUnit(await db.unit.findUnique({ where: { id }, select: owned(unitFields) }), userId);
    },
    async remove(userId, id) {
      await editable('unit', userId, id);
      await guard(db.unit.delete({ where: { id } }));
      await changed();
    },
  };

  function childOperations(model) {
    // An album can only be a solo or unit release of the same group.
    async function checkOwner(groupId, { memberId, unitId }) {
      if (memberId) await checkMembers(groupId, [memberId]);
      if (!unitId) return;
      const found = await db.unit.findFirst({ where: { id: unitId, groupId }, select: { id: true } });
      if (!found) throw new AppError(422, 'VALIDATION_FAILED', 'That unit is not in this group');
    }

    return {
      async create(userId, groupId, data) {
        await findGroup(groupId);
        await checkOwner(groupId, data);
        const row = await guard(
          db[model].create({ data: { ...data, groupId, createdById: userId }, select: owned(FIELDS[model]) }),
        );
        return shown(row, userId);
      },
      async rename(userId, id, data) {
        const row = await editable(model, userId, id);
        await checkOwner(row.groupId, data);
        return rename(model, userId, id, data, FIELDS[model]);
      },
      // The database refuses while any account's records still point at it.
      async remove(userId, id) {
        await editable(model, userId, id);
        await guard(db[model].delete({ where: { id } }));
        await changed();
      },
    };
  }

  return {
    async categories() {
      const rows = await db.category.findMany({ select: { id: true, slug: true, name: true } });
      // Listed in the order the definitions are written: photocards first.
      const order = Object.keys(CATEGORY_FIELDS);
      return rows
        .sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug))
        .map((row) => ({ ...row, fields: CATEGORY_FIELDS[row.slug] ?? [] }));
    },
    async groups(userId) {
      const mine = { where: { userId }, select: { id: true }, take: 1 };
      const rows = await db.group.findMany({
        ...byName,
        select: {
          ...owned(groupFields),
          members: { ...byName, select: owned(FIELDS.member) },
          eras: { ...byName, select: owned(FIELDS.era) },
          units: { ...byName, select: owned(unitFields) },
          items: { ...mine, where: { userId, deletedAt: null } },
          wishlist: mine,
        },
      });
      return rows.map(({ items, wishlist, members, eras, units: subunits, ...group }) => ({
        ...shown(group, userId),
        // For filters: only the groups this account has something from.
        inCollection: items.length > 0,
        inWishlist: wishlist.length > 0,
        members: members.map((member) => shown(member, userId)),
        eras: eras.map((era) => shown(era, userId)),
        units: subunits.map((unit) => shownUnit(unit, userId)),
      }));
    },
    async createGroup(userId, data) {
      const row = await guard(
        db.group.create({ data: { ...data, createdById: userId }, select: owned(groupFields) }),
      );
      return shown(row, userId);
    },
    async renameGroup(userId, id, data) {
      await editable('group', userId, id);
      return rename('group', userId, id, data, groupFields);
    },
    // Takes the creator's own members and eras with it. Anyone else's entry, or
    // any record pointing at one, keeps the whole group.
    async removeGroup(userId, id) {
      await editable('group', userId, id);
      const theirs = { groupId: id, OR: [{ createdById: null }, { createdById: { not: userId } }] };
      await guard(
        db.$transaction(async (tx) => {
          if (
            (await tx.member.count({ where: theirs })) ||
            (await tx.era.count({ where: theirs })) ||
            (await tx.unit.count({ where: theirs }))
          ) {
            throw inUse();
          }
          await tx.era.deleteMany({ where: { groupId: id } });
          await tx.unit.deleteMany({ where: { groupId: id } });
          await tx.member.deleteMany({ where: { groupId: id } });
          await tx.group.delete({ where: { id } });
        }),
      );
      await changed();
    },
    members: childOperations('member'),
    eras: childOperations('era'),
    units,
  };
}
