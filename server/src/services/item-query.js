import { Prisma } from '@prisma/client';

// One query supplies the list and the detail page, so cost, acquisition date and
// value are computed the same way everywhere. All input is bound as parameters.
export const itemSource = (userId, today) => Prisma.sql`
  FROM "CollectionItem" i
  JOIN "Category" c ON c.id = i."categoryId"
  JOIN "Group" g ON g.id = i."groupId"
  LEFT JOIN "Member" m ON m.id = i."memberId"
  LEFT JOIN "Era" e ON e.id = i."eraId"
  LEFT JOIN "Unit" u ON u.id = i."unitId"
  LEFT JOIN (
    SELECT p."itemId", sum(pc."amountIdr") AS cost, min(p."purchasedOn") AS acquired
    FROM "Purchase" p
    JOIN "PurchaseCost" pc ON pc."purchaseId" = p.id
    JOIN "CollectionItem" owned ON owned.id = p."itemId" AND owned."userId" = ${userId}::uuid
    WHERE p."voidedAt" IS NULL
    GROUP BY p."itemId"
  ) spent ON spent."itemId" = i.id
  LEFT JOIN item_valuation(${userId}::uuid, ${today}::date) v ON v.item_id = i.id
  LEFT JOIN LATERAL (
    SELECT img.id FROM "CollectionItemImage" img
    WHERE img."itemId" = i.id
    ORDER BY CASE img.role WHEN 'FRONT' THEN 0 WHEN 'MAIN' THEN 1 WHEN 'ADDITIONAL' THEN 2 ELSE 3 END,
             img."sortOrder", img."createdAt"
    LIMIT 1
  ) cover ON true`;

const columns = Prisma.sql`
  i.id, i."catalogNo", i.name, u.id AS "unitId", u.name AS "unitName", i.condition::text AS condition, i.activity::text AS activity, i."isFavorite",
  i."createdAt", c.id AS "categoryId", c.slug AS "categorySlug", c.name AS "categoryName",
  g.id AS "groupId", g.name AS "groupName", m.id AS "memberId", m.name AS "memberName",
  e.id AS "eraId", e.name AS "eraName", cover.id AS "coverImageId",
  (SELECT img.id FROM "CollectionItemImage" img WHERE img."itemId" = i.id AND img.role = 'FRONT' LIMIT 1) AS "frontImageId",
  (SELECT img.id FROM "CollectionItemImage" img WHERE img."itemId" = i.id AND img.role = 'BACK' LIMIT 1) AS "backImageId",
  spent.cost::numeric(18,2)::text AS "costIdr", spent.acquired::text AS "acquiredOn",
  v.value_idr::text AS "valueIdr", v.confidence, v.sample_size AS "sampleSize",
  v.newest_sale::text AS "newestSaleOn"`;

const SORTS = {
  added: Prisma.sql`i."createdAt"`,
  acquired: Prisma.sql`spent.acquired`,
  cost: Prisma.sql`spent.cost`,
  name: Prisma.sql`lower(i.name)`,
  value: Prisma.sql`v.value_idr`,
};

function conditions(userId, filters) {
  const where = [Prisma.sql`i."userId" = ${userId}::uuid`, Prisma.sql`i."deletedAt" IS NULL`];
  const add = (value, build) => value !== undefined && where.push(build(value));

  add(filters.id, (id) => Prisma.sql`i.id = ${id}::uuid`);
  if (filters.q) {
    const like = `%${filters.q.replace(/[\\%_]/g, '\\$&')}%`;
    where.push(Prisma.sql`(i.name ILIKE ${like} OR i."releaseName" ILIKE ${like}
      OR i.version ILIKE ${like} OR u.name ILIKE ${like}
      OR g.name ILIKE ${like} OR m.name ILIKE ${like})`);
  }
  add(filters.category, (slug) => Prisma.sql`c.slug = ${slug}`);
  add(filters.group, (id) => Prisma.sql`i."groupId" = ${id}::uuid`);
  add(filters.unit, (id) => Prisma.sql`i."unitId" = ${id}::uuid`);
  add(filters.member, (id) => Prisma.sql`i."memberId" = ${id}::uuid`);
  add(filters.era, (id) => Prisma.sql`i."eraId" = ${id}::uuid`);
  add(filters.condition, (value) => Prisma.sql`i.condition::text = ${value}`);
  add(filters.activity, (value) => Prisma.sql`i.activity::text = ${value}`);
  add(filters.favorite, (value) => Prisma.sql`i."isFavorite" = ${value === 'true'}`);
  add(filters.acquiredFrom, (day) => Prisma.sql`spent.acquired >= ${day}::date`);
  add(filters.acquiredTo, (day) => Prisma.sql`spent.acquired <= ${day}::date`);

  // Items with an unknown cost or value never match a price range.
  const price = filters.priceBasis === 'value' ? Prisma.sql`v.value_idr` : Prisma.sql`spent.cost`;
  add(filters.priceMin, (min) => Prisma.sql`${price} >= ${min}`);
  add(filters.priceMax, (max) => Prisma.sql`${price} <= ${max}`);

  return Prisma.sql`WHERE ${Prisma.join(where, ' AND ')}`;
}

export async function queryItems(db, { userId, today, filters }) {
  const { sort = 'added', order = 'desc', page = 1, pageSize = 1 } = filters;
  const source = itemSource(userId, today);
  const where = conditions(userId, filters);
  const direction = order === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;

  const [rows, [{ total }]] = await Promise.all([
    db.$queryRaw`SELECT ${columns} ${source} ${where}
      ORDER BY ${SORTS[sort]} ${direction} NULLS LAST, i."catalogNo" DESC
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    db.$queryRaw`SELECT count(*)::int AS total ${source} ${where}`,
  ]);
  return { rows, total };
}
