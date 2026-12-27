import { Prisma } from '@prisma/client';
import { AppError } from '../utils/app-error.js';

const ASKING_WINDOW_DAYS = 90;

function present({ price, priceIdr, fxRate, observedOn, ...row }) {
  return {
    ...row,
    observedOn: observedOn.toISOString().slice(0, 10),
    amount: price.toFixed(2),
    fxRate: fxRate.toFixed(8),
    amountIdr: priceIdr.toFixed(2),
  };
}

// The validator's money fields, under the column names used for observations.
const priceColumns = ({ amount, currency, fxRate, fxBasis, amountIdr }) => ({
  price: amount,
  currency,
  fxRate,
  fxBasis,
  priceIdr: amountIdr,
});

// Every observation enters through record(). A future importer would validate
// with the same schema and call it, so the rules live in one place.
export function createObservationService({ db, items, today, cache }) {
  function checkDate(observedOn) {
    if (observedOn && observedOn > today()) {
      const message = 'The date cannot be in the future';
      throw new AppError(422, 'VALIDATION_FAILED', message, [{ field: 'observedOn', message }]);
    }
  }

  async function findOwned(userId, id) {
    const row = await db.marketObservation.findFirst({
      where: { id, item: { userId, deletedAt: null } },
    });
    if (!row) throw new AppError(404, 'NOT_FOUND', 'Observation not found');
    if (row.voidedAt) throw new AppError(409, 'VOIDED', 'A voided observation cannot be changed');
    return row;
  }

  // Listings of one URL count once: the latest sighting.
  const listingKey = Prisma.sql`CASE WHEN type = 'LISTING' THEN coalesce("listingUrl", id::text) ELSE id::text END`;

  async function askingReference(itemId) {
    const [row] = await db.$queryRaw`
      WITH latest AS (
        SELECT DISTINCT ON (${listingKey}) status, "priceIdr"
        FROM "MarketObservation"
        WHERE "itemId" = ${itemId}::uuid AND type = 'LISTING' AND "voidedAt" IS NULL
          AND "observedOn" BETWEEN ${today()}::date - ${ASKING_WINDOW_DAYS}::int AND ${today()}::date
        ORDER BY ${listingKey}, "observedOn" DESC, "createdAt" DESC
      )
      SELECT count(*)::int AS count,
        round(avg("priceIdr"), 2)::text AS "averageIdr",
        round(percentile_cont(0.5) WITHIN GROUP (ORDER BY "priceIdr")::numeric, 2)::text AS "medianIdr",
        min("priceIdr")::text AS "minIdr", max("priceIdr")::text AS "maxIdr"
      FROM latest WHERE status = 'ACTIVE'`;
    return row;
  }

  async function soldReference(itemId) {
    const [row] = await db.$queryRaw`
      SELECT count(*)::int AS count, round(avg("priceIdr"), 2)::text AS "averageIdr"
      FROM "MarketObservation"
      WHERE "itemId" = ${itemId}::uuid AND type = 'SALE' AND "voidedAt" IS NULL
        AND "observedOn" BETWEEN ${today()}::date - ${ASKING_WINDOW_DAYS}::int AND ${today()}::date`;
    return row;
  }

  // Every price, sold or still on sale. Listings that were sold or removed are
  // left out: a sold one already counts through its sale.
  async function marketReference(itemId) {
    const [row] = await db.$queryRaw`
      WITH latest AS (
        SELECT DISTINCT ON (type, ${listingKey}) type::text AS type, status::text AS status, "priceIdr"
        FROM "MarketObservation"
        WHERE "itemId" = ${itemId}::uuid AND "voidedAt" IS NULL
          AND "observedOn" BETWEEN ${today()}::date - ${ASKING_WINDOW_DAYS}::int AND ${today()}::date
        ORDER BY type, ${listingKey}, "observedOn" DESC, "createdAt" DESC
      )
      SELECT count(*)::int AS count,
        (count(*) FILTER (WHERE type = 'SALE'))::int AS sold,
        round(avg("priceIdr"), 2)::text AS "averageIdr"
      FROM latest WHERE type = 'SALE' OR status = 'ACTIVE'`;
    return row;
  }

  async function valuation(userId, itemId) {
    const { valuation } = await items.get(userId, itemId);
    return {
      ...valuation,
      basis: valuation.valueIdr ? 'COMPLETED_SALES' : null,
      askingReference: await askingReference(itemId),
      soldReference: await soldReference(itemId),
      marketReference: await marketReference(itemId),
    };
  }

  async function priceStats(userId, itemId, { from, to, source, type }) {
    await items.findOwned(userId, itemId);
    const where = [Prisma.sql`"itemId" = ${itemId}::uuid`, Prisma.sql`"voidedAt" IS NULL`];
    if (from) where.push(Prisma.sql`"observedOn" >= ${from}::date`);
    if (to) where.push(Prisma.sql`"observedOn" <= ${to}::date`);
    if (source) where.push(Prisma.sql`source = ${source}`);
    if (type) where.push(Prisma.sql`type::text = ${type}`);

    // A listing seen several times in one month counts once in that month.
    const chosen = Prisma.sql`
      WITH chosen AS (
        SELECT DISTINCT ON (type, date_trunc('month', "observedOn"), ${listingKey})
          id, type::text AS type, "observedOn", "priceIdr", source
        FROM "MarketObservation"
        WHERE ${Prisma.join(where, ' AND ')}
        ORDER BY type, date_trunc('month', "observedOn"), ${listingKey},
          "observedOn" DESC, "createdAt" DESC
      )`;
    const [points, months, sources] = await Promise.all([
      db.$queryRaw`${chosen}
        SELECT id, type, "observedOn"::text AS "observedOn", "priceIdr"::text AS "amountIdr", source
        FROM chosen ORDER BY "observedOn", id`,
      db.$queryRaw`${chosen}
        SELECT to_char("observedOn", 'YYYY-MM') AS month, type, count(*)::int AS count,
          round(avg("priceIdr"), 2)::text AS "averageIdr",
          round(percentile_cont(0.5) WITHIN GROUP (ORDER BY "priceIdr")::numeric, 2)::text AS "medianIdr",
          min("priceIdr")::text AS "minIdr", max("priceIdr")::text AS "maxIdr"
        FROM chosen GROUP BY 1, 2 ORDER BY 1 DESC, 2 DESC`,
      db.marketObservation.findMany({
        where: { itemId, voidedAt: null },
        distinct: ['source'],
        select: { source: true },
        orderBy: { source: 'asc' },
      }),
    ]);
    return { points, months, sources: sources.map((row) => row.source) };
  }

  return {
    async list(userId, itemId) {
      await items.findOwned(userId, itemId);
      const rows = await db.marketObservation.findMany({
        where: { itemId },
        orderBy: [{ observedOn: 'desc' }, { createdAt: 'desc' }],
      });
      return rows.map(present);
    },
    async record(userId, itemId, { price, observedOn, status, ...data }) {
      await items.findOwned(userId, itemId);
      checkDate(observedOn);
      const create = db.marketObservation.create({
        data: {
          ...data,
          ...priceColumns(price),
          itemId,
          observedOn: new Date(observedOn),
          status: data.type === 'SALE' ? 'SOLD' : (status ?? 'ACTIVE'),
        },
      });
      const close =
        data.type === 'SALE' &&
        data.listingUrl &&
        db.marketObservation.updateMany({
          where: { itemId, type: 'LISTING', listingUrl: data.listingUrl, voidedAt: null },
          data: { status: 'SOLD' },
        });
      const [row] = await db.$transaction([create, ...(close ? [close] : [])]);
      return present(row);
    },
    async update(userId, id, { price, observedOn, status, ...changes }) {
      const current = await findOwned(userId, id);
      checkDate(observedOn);
      const { count } = await db.marketObservation.updateMany({
        where: { id, voidedAt: null },
        data: {
          ...changes,
          ...(price && priceColumns(price)),
          ...(observedOn && { observedOn: new Date(observedOn) }),
          ...(status && current.type === 'LISTING' && { status }),
        },
      });
      if (!count) throw new AppError(409, 'VOIDED', 'A voided observation cannot be changed');
      return present(await db.marketObservation.findUnique({ where: { id } }));
    },
    // The listing stays as history, marked sold; the sale is what counts.
    async markSold(userId, id, { price, observedOn, ...data }) {
      const listing = await findOwned(userId, id);
      if (listing.type !== 'LISTING') {
        throw new AppError(409, 'NOT_A_LISTING', 'Only a listing can be marked as sold');
      }
      checkDate(observedOn);
      // Every sighting of the same address, so none of them counts as still listed.
      const same = listing.listingUrl ? { listingUrl: listing.listingUrl } : { id };
      const row = await db.$transaction(async (tx) => {
        // Claim the listing first, so two requests cannot both record a sale.
        const { count } = await tx.marketObservation.updateMany({
          where: { id, voidedAt: null, status: { not: 'SOLD' } },
          data: { status: 'SOLD' },
        });
        if (!count) throw new AppError(409, 'ALREADY_SOLD', 'This listing is already marked sold');
        await tx.marketObservation.updateMany({
          where: { itemId: listing.itemId, type: 'LISTING', voidedAt: null, ...same },
          data: { status: 'SOLD' },
        });
        return tx.marketObservation.create({
          data: {
            ...data,
            ...priceColumns(price),
            itemId: listing.itemId,
            observedOn: new Date(observedOn),
            type: 'SALE',
            status: 'SOLD',
          },
        });
      });
      return present(row);
    },
    // Every sighting of the same address changes together.
    async markRemoved(userId, id) {
      const listing = await findOwned(userId, id);
      if (listing.type !== 'LISTING') {
        throw new AppError(409, 'NOT_A_LISTING', 'Only a listing can be taken off sale');
      }
      if (listing.status === 'SOLD') {
        throw new AppError(409, 'ALREADY_SOLD', 'This listing is already marked sold');
      }
      const same = listing.listingUrl ? { listingUrl: listing.listingUrl } : { id };
      await db.marketObservation.updateMany({
        where: {
          itemId: listing.itemId,
          type: 'LISTING',
          voidedAt: null,
          status: { not: 'SOLD' },
          ...same,
        },
        data: { status: 'REMOVED' },
      });
      return present(await db.marketObservation.findUnique({ where: { id } }));
    },
    // Undoes "sold" or "removed". A sale recorded for a listing is voided and the
    // listing reopened; a sale with no listing behind it was one all along.
    async relist(userId, id) {
      const row = await findOwned(userId, id);
      const { itemId, listingUrl } = row;
      const listings = {
        itemId,
        type: 'LISTING',
        voidedAt: null,
        ...(listingUrl ? { listingUrl } : { id }),
      };
      if (row.type === 'LISTING') {
        if (row.status === 'SOLD') {
          throw new AppError(409, 'ALREADY_SOLD', 'Use the sale to put this listing back on sale');
        }
        await db.marketObservation.updateMany({
          where: { ...listings, status: { not: 'SOLD' } },
          data: { status: 'ACTIVE' },
        });
      } else {
        await db.$transaction(async (tx) => {
          const sold = listingUrl
            ? await tx.marketObservation.count({ where: { ...listings, status: 'SOLD' } })
            : 0;
          const { count } = await tx.marketObservation.updateMany({
            where: { id, type: 'SALE', voidedAt: null },
            data: sold ? { voidedAt: new Date() } : { type: 'LISTING', status: 'ACTIVE' },
          });
          if (!count) throw new AppError(409, 'CHANGED', 'This entry has already changed');
          if (!sold) return;
          const otherSales = await tx.marketObservation.count({
            where: { itemId, listingUrl, type: 'SALE', voidedAt: null },
          });
          if (!otherSales) {
            await tx.marketObservation.updateMany({ where: listings, data: { status: 'ACTIVE' } });
          }
        });
      }
      return present(await db.marketObservation.findUnique({ where: { id } }));
    },
    async void(userId, id) {
      await findOwned(userId, id);
      return present(
        await db.marketObservation.update({ where: { id }, data: { voidedAt: new Date() } }),
      );
    },
    // Cached per day, because the valuation windows move with the date.
    valuation: (userId, itemId) =>
      cache.wrap(userId, `valuation-v3:${itemId}:${today()}`, () => valuation(userId, itemId)),
    priceStats: (userId, itemId, filters) =>
      cache.wrap(userId, `price-stats:${itemId}:${today()}:${JSON.stringify(filters)}`, () =>
        priceStats(userId, itemId, filters),
      ),
  };
}
