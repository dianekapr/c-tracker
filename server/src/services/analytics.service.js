import { Prisma } from '@prisma/client';
import { itemSource } from './item-query.js';

const money = (expression) => Prisma.sql`(${expression})::numeric(18,2)::text`;
const RECENT = 5;

// Figures across the whole collection. Removed items are left out everywhere.
export function createAnalyticsService({ db, items, today, cache }) {
  const owned = (userId, date) =>
    Prisma.sql`${itemSource(userId, date)} WHERE i."userId" = ${userId}::uuid AND i."deletedAt" IS NULL`;

  const breakdown = (userId, date, label) => db.$queryRaw`
    SELECT ${label} AS name, count(*)::int AS items, count(v.value_idr)::int AS valued,
      ${money(Prisma.sql`sum(spent.cost)`)} AS "costIdr",
      ${money(Prisma.sql`sum(v.value_idr)`)} AS "valueIdr"
    ${owned(userId, date)}
    GROUP BY 1 ORDER BY 2 DESC, 1`;
  const byCategory = (userId, date) => breakdown(userId, date, Prisma.sql`c.name`);
  const byGroup = (userId, date) => breakdown(userId, date, Prisma.sql`g.name`);

  // Profit or loss only compares items that have both a cost and a value.
  async function totals(userId, date) {
    const matched = Prisma.sql`spent.cost IS NOT NULL AND v.value_idr IS NOT NULL`;
    const paid = Prisma.sql`sum(spent.cost) FILTER (WHERE ${matched})`;
    const worth = Prisma.sql`sum(v.value_idr) FILTER (WHERE ${matched})`;
    const [row] = await db.$queryRaw`
      SELECT count(*)::int AS items,
        count(spent.cost)::int AS costed,
        count(v.value_idr)::int AS valued,
        count(*) FILTER (WHERE v.confidence = 'LOW')::int AS low,
        count(*) FILTER (WHERE v.confidence = 'STALE')::int AS stale,
        count(*) FILTER (WHERE ${matched})::int AS matched,
        ${money(Prisma.sql`sum(spent.cost)`)} AS "costIdr",
        ${money(Prisma.sql`sum(v.value_idr)`)} AS "valueIdr",
        ${money(Prisma.sql`${worth} - ${paid}`)} AS "gainIdr",
        round((${worth} - ${paid}) / nullif(${paid}, 0) * 100, 1)::text AS "gainPercent"
      ${owned(userId, date)}`;
    return row;
  }

  const mostValuable = async (userId) => {
    const { data } = await items.list(userId, {
      sort: 'value',
      order: 'desc',
      page: 1,
      pageSize: RECENT,
      priceBasis: 'cost',
    });
    return data.filter((item) => item.valuation.valueIdr);
  };

  async function dashboard(userId, date) {
    const [summary, categories, recent, prices, valuable, wishes] = await Promise.all([
      totals(userId, date),
      byCategory(userId, date),
      items.list(userId, {
        sort: 'added',
        order: 'desc',
        page: 1,
        pageSize: RECENT,
        priceBasis: 'cost',
      }),
      db.$queryRaw`
        SELECT o.id, o.type::text AS type, o."priceIdr"::text AS "amountIdr",
          o."observedOn"::text AS "observedOn", o.source, i.id AS "itemId", i.name AS "itemName"
        FROM "MarketObservation" o
        JOIN "CollectionItem" i ON i.id = o."itemId"
        WHERE i."userId" = ${userId}::uuid AND i."deletedAt" IS NULL AND o."voidedAt" IS NULL
        ORDER BY o."createdAt" DESC LIMIT ${RECENT}`,
      mostValuable(userId),
      db.wishlistItem.count({
        where: { userId, status: { in: ['WANTED', 'SEARCHING', 'ORDERED'] } },
      }),
    ]);
    return {
      totals: { ...summary, wishes },
      categories,
      recentItems: recent.data,
      recentPrices: prices,
      mostValuable: valuable,
    };
  }

  async function reports(userId, date, months) {
    const first = Prisma.sql`(date_trunc('month', ${date}::date::timestamp) - make_interval(months => ${months - 1}::int))`;
    const series = Prisma.sql`generate_series(${first}, date_trunc('month', ${date}::date::timestamp), interval '1 month') AS m`;

    const spending = db.$queryRaw`
      SELECT to_char(m, 'YYYY-MM') AS month, count(DISTINCT s.id)::int AS purchases,
        ${money(Prisma.sql`coalesce(sum(s.amount), 0)`)} AS "amountIdr"
      FROM ${series}
      LEFT JOIN (
        SELECT p.id, p."purchasedOn", pc."amountIdr" AS amount
        FROM "Purchase" p
        JOIN "PurchaseCost" pc ON pc."purchaseId" = p.id
        JOIN "CollectionItem" i ON i.id = p."itemId"
        WHERE i."userId" = ${userId}::uuid AND i."deletedAt" IS NULL AND p."voidedAt" IS NULL
      ) s ON date_trunc('month', s."purchasedOn"::timestamp) = m
      GROUP BY m ORDER BY m`;

    // Each month end: items bought by then, valued with the prices known by then.
    // Only items with a value are summed, so "paid" and "value" cover the same ones.
    const history = db.$queryRaw`
      SELECT to_char(m, 'YYYY-MM') AS month, x.*
      FROM ${series}
      CROSS JOIN LATERAL (
        SELECT LEAST((m + interval '1 month - 1 day')::date, ${date}::date) AS day
      ) point
      CROSS JOIN LATERAL (
        SELECT count(*)::int AS items, count(v.value_idr)::int AS valued,
          ${money(Prisma.sql`sum(v.value_idr)`)} AS "valueIdr",
          ${money(Prisma.sql`sum(spent.cost) FILTER (WHERE v.value_idr IS NOT NULL)`)} AS "paidIdr"
        FROM "CollectionItem" i
        JOIN (
          SELECT p."itemId", sum(pc."amountIdr") AS cost
          FROM "Purchase" p JOIN "PurchaseCost" pc ON pc."purchaseId" = p.id
          WHERE p."voidedAt" IS NULL AND p."purchasedOn" <= point.day
          GROUP BY p."itemId"
        ) spent ON spent."itemId" = i.id
        LEFT JOIN item_valuation(${userId}::uuid, point.day) v ON v.item_id = i.id
        WHERE i."userId" = ${userId}::uuid AND i."deletedAt" IS NULL
      ) x
      ORDER BY m`;

    // First against last monthly price median in the range; needs two months.
    const movers = db.$queryRaw`
      WITH latest AS (
        -- One listing per link in a month, its latest sighting. Every sale counts.
        SELECT DISTINCT ON (o."itemId", date_trunc('month', o."observedOn"::timestamp), o.type,
            CASE WHEN o.type = 'LISTING' THEN coalesce(o."listingUrl", o.id::text) ELSE o.id::text END)
          o."itemId" AS item, date_trunc('month', o."observedOn"::timestamp) AS month,
          o.type, o.status, o."priceIdr" AS price
        FROM "MarketObservation" o
        JOIN "CollectionItem" i ON i.id = o."itemId"
        WHERE i."userId" = ${userId}::uuid AND i."deletedAt" IS NULL AND o."voidedAt" IS NULL
          AND o."observedOn" >= ${first}::date AND o."observedOn" <= ${date}::date
        ORDER BY o."itemId", date_trunc('month', o."observedOn"::timestamp), o.type,
          CASE WHEN o.type = 'LISTING' THEN coalesce(o."listingUrl", o.id::text) ELSE o.id::text END,
          o."observedOn" DESC, o."createdAt" DESC
      ), monthly AS (
        SELECT item, month, round(percentile_cont(0.5) WITHIN GROUP (ORDER BY price)::numeric, 2) AS median
        FROM latest WHERE type = 'SALE' OR status = 'ACTIVE'
        GROUP BY 1, 2
      ), ends AS (
        SELECT item, (array_agg(median ORDER BY month))[1] AS earlier,
          (array_agg(median ORDER BY month DESC))[1] AS later,
          to_char(min(month), 'YYYY-MM') AS since, to_char(max(month), 'YYYY-MM') AS until
        FROM monthly GROUP BY item HAVING count(*) > 1
      )
      SELECT i.id, i.name, e.since, e.until,
        e.earlier::text AS "fromIdr", e.later::text AS "toIdr",
        (e.later - e.earlier)::text AS "changeIdr",
        round((e.later - e.earlier) / nullif(e.earlier, 0) * 100, 1)::text AS "changePercent"
      FROM ends e JOIN "CollectionItem" i ON i.id = e.item
      WHERE e.later <> e.earlier
      ORDER BY (e.later - e.earlier) / nullif(e.earlier, 0) DESC, i.name`;

    const [spent, values, changes, categories, groups, valuable, summary] = await Promise.all([
      spending,
      history,
      movers,
      byCategory(userId, date),
      byGroup(userId, date),
      mostValuable(userId),
      totals(userId, date),
    ]);
    const rising = changes.filter((row) => !row.changeIdr.startsWith('-'));
    const falling = changes.filter((row) => row.changeIdr.startsWith('-')).reverse();
    return {
      spending: spent,
      valueHistory: values,
      increases: rising.slice(0, RECENT),
      decreases: falling.slice(0, RECENT),
      categories,
      groups,
      mostValuable: valuable,
      withoutPurchase: summary.items - summary.costed,
    };
  }

  return {
    dashboard(userId) {
      const date = today();
      return cache.wrap(userId, `dashboard:${date}`, () => dashboard(userId, date));
    },
    reports(userId, { months }) {
      const date = today();
      return cache.wrap(userId, `reports:${date}:${months}`, () => reports(userId, date, months));
    },
  };
}
