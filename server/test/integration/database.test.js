import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db, resetDb } from './helpers.js';

// Rules that live in hand-written migration SQL.
const AS_OF = '2026-12-24';
let user;
let group;
let other;
let item;
let category;

const day = (value) => new Date(value);

beforeEach(async () => {
  await resetDb();
  user = await db.user.create({ data: { email: 'a@example.test', passwordHash: 'x' } });
  category = await db.category.findUnique({ where: { slug: 'photocard' } });
  const include = { members: true, eras: true };
  const make = (name) =>
    db.group.create({
      data: {
        createdById: user.id,
        name,
        members: { create: { name: 'M' } },
        eras: { create: { name: 'E' } },
      },
      include,
    });
  group = await make('A');
  other = await make('B');
  item = await db.collectionItem.create({ data: itemData({ catalogNo: 1 }) });
});
afterAll(() => db.$disconnect());

const itemData = (extra) => ({
  userId: user.id,
  categoryId: category.id,
  groupId: group.id,
  name: 'card',
  ...extra,
});

const observe = (price, observedOn, extra = {}) =>
  db.marketObservation.create({
    data: {
      itemId: item.id,
      type: 'SALE',
      status: 'SOLD',
      price,
      priceIdr: price,
      currency: 'IDR',
      fxRate: 1,
      fxBasis: 'RATE',
      observedOn: day(observedOn),
      source: 'test',
      ...extra,
    },
  });

const valuation = async () => {
  const [row] = await db.$queryRaw`
    SELECT value_idr::text AS value, confidence, sample_size AS size
    FROM item_valuation(${user.id}::uuid, ${AS_OF}::date)`;
  return row;
};

describe('group consistency', () => {
  it('allows a unit item without a member', () => {
    expect(item.memberId).toBeNull();
  });

  it('rejects a member or era of another group', async () => {
    const update = (data) => db.collectionItem.update({ where: { id: item.id }, data });
    await expect(update({ memberId: other.members[0].id })).rejects.toThrow(/member does not/);
    await expect(update({ eraId: other.eras[0].id })).rejects.toThrow(/era does not/);
  });

  it('applies to the wishlist too', async () => {
    await expect(
      db.wishlistItem.create({
        data: {
          userId: user.id,
          categoryId: category.id,
          groupId: group.id,
          memberId: other.members[0].id,
          name: 'want',
        },
      }),
    ).rejects.toThrow(/member does not/);
  });

  it('lets every account use the same group', async () => {
    const stranger = await db.user.create({ data: { email: 'b@example.test', passwordHash: 'x' } });
    const made = await db.collectionItem.create({ data: itemData({ catalogNo: 2, userId: stranger.id }) });
    expect(made.groupId).toBe(group.id);
  });
});

describe('shared catalog names', () => {
  it('are unique ignoring capitals and spacing, members and eras per group', async () => {
    await expect(db.group.create({ data: { name: '  a ' } })).rejects.toMatchObject({ code: 'P2002' });
    for (const model of ['member', 'era']) {
      const name = model === 'member' ? 'm' : ' e';
      await expect(db[model].create({ data: { groupId: group.id, name } })).rejects.toMatchObject({
        code: 'P2002',
      });
    }
    await db.member.create({ data: { groupId: group.id, name: 'Two  words' } });
    await expect(
      db.member.create({ data: { groupId: group.id, name: 'two words' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('are never removed along with something else', async () => {
    await expect(db.group.delete({ where: { id: other.id } })).rejects.toThrow();
    await db.era.create({ data: { groupId: other.id, name: 'Solo', memberId: other.members[0].id } });
    await expect(db.member.delete({ where: { id: other.members[0].id } })).rejects.toThrow();
  });
});

describe('money and images', () => {
  it('rejects a conversion that does not match its rate', async () => {
    await expect(observe(100, '2026-12-01', { currency: 'USD', fxRate: 16000 })).rejects.toThrow(
      /observation_money/,
    );
  });

  it('allows one ITEM cost line per purchase', async () => {
    const line = {
      kind: 'ITEM',
      amount: 1,
      amountIdr: 1,
      currency: 'IDR',
      fxRate: 1,
      fxBasis: 'RATE',
    };
    await expect(
      db.purchase.create({
        data: { itemId: item.id, purchasedOn: day(AS_OF), costs: { create: [line, line] } },
      }),
    ).rejects.toThrow();
  });

  it('allows one FRONT image but several ADDITIONAL ones', async () => {
    const image = (role, storageKey) =>
      db.collectionItemImage.create({
        data: {
          itemId: item.id,
          role,
          storageKey,
          mimeType: 'image/webp',
          width: 1,
          height: 1,
          byteSize: 1,
        },
      });
    await image('FRONT', 'a');
    await expect(image('FRONT', 'b')).rejects.toThrow();
    await image('ADDITIONAL', 'c');
    await image('ADDITIONAL', 'd');
  });
});

describe('item_valuation', () => {
  it('counts what is on sale beside what sold, each link once', async () => {
    const listing = { type: 'LISTING', status: 'ACTIVE', listingUrl: 'https://example.com/card' };
    await observe(900000, '2026-12-01', listing);
    await observe(300000, '2026-12-02', listing);
    await observe(100000, '2026-12-03');
    expect(await valuation()).toEqual({ value: '200000.00', confidence: 'LOW', size: 2 });
  });

  it('ignores sold or removed listings, voided sales and prices older than 180 days', async () => {
    await observe(900000, '2026-12-01', { type: 'LISTING', status: 'REMOVED' });
    await observe(800000, '2026-12-01', { type: 'LISTING', status: 'SOLD' });
    await observe(700000, '2026-12-01', { voidedAt: new Date() });
    await observe(600000, '2026-01-01');
    expect(await valuation()).toBeUndefined();
  });

  it('is STALE with only older sales', async () => {
    await observe(100000, '2026-08-01');
    expect(await valuation()).toEqual({ value: '100000.00', confidence: 'STALE', size: 1 });
  });

  it('is LOW with two recent sales and ignores older ones', async () => {
    await observe(100000, '2026-08-01');
    await observe(200000, '2026-12-10');
    await observe(300000, '2026-12-11');
    expect(await valuation()).toEqual({ value: '250000.00', confidence: 'LOW', size: 2 });
  });

  it('is GOOD with three recent sales and uses the median', async () => {
    await observe(100000, '2026-12-01');
    await observe(120000, '2026-12-02');
    await observe(900000, '2026-12-03');
    expect(await valuation()).toEqual({ value: '120000.00', confidence: 'GOOD', size: 3 });
  });
});
