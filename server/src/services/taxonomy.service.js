import { CATEGORY_FIELDS } from '@archive/shared/categories';
import { AppError } from '../utils/app-error.js';

const notFound = () => new AppError(404, 'NOT_FOUND', 'Resource not found');
const byName = { orderBy: { name: 'asc' } };
const groupFields = { id: true, name: true, mbid: true, isSoloist: true };
const FIELDS = {
  member: { id: true, name: true, mbid: true },
  era: { id: true, name: true, memberId: true },
};

// Turn database constraint errors into answers the client can act on.
async function guard(query) {
  try {
    return await query;
  } catch (error) {
    if (error.code === 'P2002') {
      throw new AppError(409, 'ALREADY_EXISTS', 'That name is already in use');
    }
    if (error.code === 'P2003' || error.code === 'P2014') {
      throw new AppError(409, 'IN_USE', 'It is still used by items or wishlist entries');
    }
    if (error.code === 'P2025') throw notFound();
    throw error;
  }
}

// Every query is limited to the signed-in user. Members and eras are reached
// through their group, so another user's ids behave like missing ones.
export function createTaxonomyService({ db }) {
  async function ownGroup(userId, id) {
    const group = await db.group.findFirst({ where: { id, userId }, select: { id: true } });
    if (!group) throw notFound();
    return group;
  }

  function childOperations(model) {
    const child = { select: FIELDS[model] };
    // An album can only be a solo release of someone in the same group.
    async function ownMember(groupId, memberId) {
      if (!memberId) return;
      const found = await db.member.findFirst({ where: { id: memberId, groupId }, select: { id: true } });
      if (!found) throw new AppError(422, 'VALIDATION_FAILED', 'That member is not in this group');
    }

    return {
      async create(userId, groupId, data) {
        await ownGroup(userId, groupId);
        await ownMember(groupId, data.memberId);
        return guard(db[model].create({ data: { ...data, groupId }, ...child }));
      },
      async rename(userId, id, data) {
        if (data.memberId) {
          const era = await db.era.findFirst({ where: { id, group: { userId } }, select: { groupId: true } });
          if (!era) throw notFound();
          await ownMember(era.groupId, data.memberId);
        }
        return guard(db[model].update({ where: { id, group: { userId } }, data, ...child }));
      },
      async remove(userId, id) {
        await guard(db[model].delete({ where: { id, group: { userId } } }));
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
    groups: (userId) =>
      db.group.findMany({
        where: { userId },
        ...byName,
        select: {
          ...groupFields,
          members: { ...byName, select: FIELDS.member },
          eras: { ...byName, select: FIELDS.era },
        },
      }),
    createGroup: (userId, data) =>
      guard(db.group.create({ data: { ...data, userId }, select: groupFields })),
    renameGroup: (userId, id, data) =>
      guard(db.group.update({ where: { id, userId }, data, select: groupFields })),
    async removeGroup(userId, id) {
      await guard(db.group.delete({ where: { id, userId } }));
    },
    members: childOperations('member'),
    eras: childOperations('era'),
  };
}
