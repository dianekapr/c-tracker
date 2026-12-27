import { AppError } from '../utils/app-error.js';

const MAX_OFFERS = 50;
const notFound = () => new AppError(404, 'NOT_FOUND', 'Offer not found');

const total = (row) => row.priceIdr.plus(row.shippingIdr ?? 0);

// The wish it belongs to is already in the address, so it is not repeated.
const present = ({ price, priceIdr, fxRate, shippingIdr, ...row }) => ({
  ...row,
  wishlistItemId: undefined,
  wishlistItem: undefined,
  amount: price.toFixed(2),
  fxRate: fxRate.toFixed(8),
  amountIdr: priceIdr.toFixed(2),
  shippingIdr: shippingIdr?.toFixed(2) ?? null,
  totalIdr: total({ priceIdr, shippingIdr }).toFixed(2),
});

// The validator's money fields, under the column names used here.
const priceColumns = ({ amount, currency, fxRate, fxBasis, amountIdr }) => ({
  price: amount,
  currency,
  fxRate,
  fxBasis,
  priceIdr: amountIdr,
});

export function createOfferService({ db }) {
  async function findWish(userId, id) {
    const wish = await db.wishlistItem.findFirst({ where: { id, userId }, select: { status: true } });
    if (!wish) throw new AppError(404, 'NOT_FOUND', 'Wishlist entry not found');
    return wish;
  }
  // Once it is in the collection, the comparison is history.
  function checkOpen(wish) {
    if (wish.status === 'ACQUIRED') {
      throw new AppError(409, 'ALREADY_ACQUIRED', 'This entry is already in your collection');
    }
  }
  async function findOwned(userId, id) {
    const offer = await db.wishlistOffer.findFirst({
      where: { id, wishlistItem: { userId } },
      include: { wishlistItem: { select: { status: true } } },
    });
    if (!offer) throw notFound();
    checkOpen(offer.wishlistItem);
    return offer;
  }
  return {
    // Those still on sale first, cheapest first, postage included.
    async list(userId, wishId) {
      await findWish(userId, wishId);
      const rows = await db.wishlistOffer.findMany({
        where: { wishlistItemId: wishId },
        orderBy: { createdAt: 'asc' },
      });
      return rows.sort((a, b) => a.gone - b.gone || total(a).comparedTo(total(b))).map(present);
    },
    async create(userId, wishId, { price, ...data }) {
      checkOpen(await findWish(userId, wishId));
      if ((await db.wishlistOffer.count({ where: { wishlistItemId: wishId } })) >= MAX_OFFERS) {
        throw new AppError(409, 'TOO_MANY_OFFERS', `A wish holds ${MAX_OFFERS} offers`);
      }
      return present(
        await db.wishlistOffer.create({
          data: { ...data, ...priceColumns(price), wishlistItemId: wishId },
        }),
      );
    },
    async update(userId, id, { price, ...changes }) {
      await findOwned(userId, id);
      return present(
        await db.wishlistOffer.update({
          where: { id },
          data: { ...changes, ...(price && priceColumns(price)) },
        }),
      );
    },
    async remove(userId, id) {
      await findOwned(userId, id);
      await db.wishlistOffer.delete({ where: { id } });
    },
  };
}
