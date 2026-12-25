import { sumIdr } from '@archive/shared/money';
import { AppError } from '../utils/app-error.js';

const include = { costs: { orderBy: [{ kind: 'asc' }, { id: 'asc' }] } };
const day = (date) => date.toISOString().slice(0, 10);

function present({ costs, purchasedOn, ...purchase }) {
  const lines = costs.map((line) => ({
    id: line.id,
    kind: line.kind,
    label: line.label,
    currency: line.currency,
    fxBasis: line.fxBasis,
    amount: line.amount.toFixed(2),
    fxRate: line.fxRate.toFixed(8),
    amountIdr: line.amountIdr.toFixed(2),
  }));
  return {
    id: purchase.id,
    itemId: purchase.itemId,
    purchasedOn: day(purchasedOn),
    seller: purchase.seller,
    platform: purchase.platform,
    notes: purchase.notes,
    voidedAt: purchase.voidedAt,
    totalIdr: sumIdr(lines.map((line) => line.amountIdr)),
    costs: lines,
  };
}

export function createPurchaseService({ db, items, today }) {
  function checkDate(purchasedOn) {
    if (purchasedOn && purchasedOn > today()) {
      const message = 'Purchase date cannot be in the future';
      throw new AppError(422, 'VALIDATION_FAILED', message, [{ field: 'purchasedOn', message }]);
    }
  }

  async function findOwned(userId, id) {
    const purchase = await db.purchase.findFirst({
      where: { id, item: { userId, deletedAt: null } },
    });
    if (!purchase) throw new AppError(404, 'NOT_FOUND', 'Purchase not found');
    if (purchase.voidedAt) {
      throw new AppError(409, 'VOIDED', 'A voided purchase cannot be changed');
    }
    return purchase;
  }

  // Read outside transactions: Prisma loads relations in parallel, which one
  // transaction connection should not be asked to do.
  const read = async (id) => present(await db.purchase.findUnique({ where: { id }, include }));

  // Shared with the wishlist's move-to-collection transaction.
  function insert(client, itemId, { costs, purchasedOn, ...data }) {
    checkDate(purchasedOn);
    return client.purchase.create({
      data: { ...data, itemId, purchasedOn: new Date(purchasedOn), costs: { create: costs } },
      select: { id: true },
    });
  }

  return {
    insert,
    checkDate,
    async list(userId, itemId) {
      await items.findOwned(userId, itemId);
      const rows = await db.purchase.findMany({
        where: { itemId },
        include,
        orderBy: [{ purchasedOn: 'desc' }, { createdAt: 'desc' }],
      });
      return rows.map(present);
    },
    async create(userId, itemId, data) {
      await items.findOwned(userId, itemId);
      const { id } = await insert(db, itemId, data);
      return read(id);
    },
    async update(userId, id, { costs, purchasedOn, ...changes }) {
      await findOwned(userId, id);
      checkDate(purchasedOn);
      await db.$transaction(async (tx) => {
        // Claiming the row first stops an edit from slipping past a void.
        const { count } = await tx.purchase.updateMany({
          where: { id, voidedAt: null },
          data: {
            ...changes,
            updatedAt: new Date(),
            ...(purchasedOn && { purchasedOn: new Date(purchasedOn) }),
          },
        });
        if (!count) throw new AppError(409, 'VOIDED', 'A voided purchase cannot be changed');
        // Cost lines are only rewritten when new ones are sent.
        if (costs) {
          await tx.purchaseCost.deleteMany({ where: { purchaseId: id } });
          await tx.purchaseCost.createMany({
            data: costs.map((line) => ({ ...line, purchaseId: id })),
          });
        }
      });
      return read(id);
    },
    async void(userId, id) {
      await findOwned(userId, id);
      return present(
        await db.purchase.update({ where: { id }, data: { voidedAt: new Date() }, include }),
      );
    },
    // The most recent rate this user typed, offered as a suggestion only.
    async lastRate(userId, currency) {
      const owned = { currency };
      const [cost, seen] = await Promise.all([
        db.purchaseCost.findFirst({
          where: { ...owned, purchase: { voidedAt: null, item: { userId } } },
          orderBy: [{ purchase: { purchasedOn: 'desc' } }, { purchase: { createdAt: 'desc' } }],
          select: { fxRate: true, purchase: { select: { purchasedOn: true } } },
        }),
        db.marketObservation.findFirst({
          where: { ...owned, voidedAt: null, item: { userId } },
          orderBy: [{ observedOn: 'desc' }, { createdAt: 'desc' }],
          select: { fxRate: true, observedOn: true },
        }),
      ]);
      const [latest] = [
        cost && { fxRate: cost.fxRate, date: cost.purchase.purchasedOn },
        seen && { fxRate: seen.fxRate, date: seen.observedOn },
      ]
        .filter(Boolean)
        .sort((x, y) => y.date - x.date);
      return latest ? { fxRate: latest.fxRate.toFixed(8), date: day(latest.date) } : null;
    },
  };
}
