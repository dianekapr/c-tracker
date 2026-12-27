import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, resetDb, signedIn } from './helpers.js';

let a;
let b;
let wish;

beforeEach(async () => {
  await resetDb();
  const app = buildApp();
  a = await signedIn(app, 'a@example.test');
  b = await signedIn(app, 'b@example.test');
  const group = (await a.agent.post('/api/v1/groups').send({ name: 'Offer Group' })).body.data;
  const [category] = (await a.agent.get('/api/v1/categories')).body.data;
  wish = (
    await a.agent
      .post('/api/v1/wishlist')
      .send({ name: 'Wanted card', categoryId: category.id, groupId: group.id })
      .expect(201)
  ).body.data;
});
afterAll(() => db.$disconnect());

const offer = (amount, extra) => ({
  price: { amount: String(amount), currency: 'IDR' },
  source: 'Shopee',
  ...extra,
});
const add = (data, who = a) => who.agent.post(`/api/v1/wishlist/${wish.id}/offers`).send(data);
const list = async () => (await a.agent.get(`/api/v1/wishlist/${wish.id}/offers`).expect(200)).body.data;

describe('wishlist offers', () => {
  it('orders by price with postage, with those gone last', async () => {
    await add(offer(100000, { shippingIdr: '50000' })).expect(201);
    await add(offer(120000, { shippingIdr: '' })).expect(201);
    const sold = (await add(offer(50000)).expect(201)).body.data;
    await a.agent.patch(`/api/v1/wishlist-offers/${sold.id}`).send({ gone: true }).expect(200);
    await add({ ...offer(1), price: { amount: '10000', currency: 'KRW', fxRate: '11.5' } }).expect(201);
    expect((await list()).map((o) => [o.totalIdr, o.gone])).toEqual([
      ['115000.00', false],
      ['120000.00', false],
      ['150000.00', false],
      ['50000.00', true],
    ]);
  });

  it('rejects bad input', async () => {
    await add(offer(0)).expect(422);
    await add(offer(1, { shippingIdr: '-5' })).expect(422);
    await add(offer(1, { listingUrl: 'javascript:alert(1)' })).expect(422);
    await add(offer(1, { source: ' ' })).expect(422);
  });

  it('is private to its owner', async () => {
    const made = (await add(offer(1000)).expect(201)).body.data;
    await add(offer(1000), b).expect(404);
    await b.agent.get(`/api/v1/wishlist/${wish.id}/offers`).expect(404);
    await b.agent.patch(`/api/v1/wishlist-offers/${made.id}`).send({ gone: true }).expect(404);
    await b.agent.delete(`/api/v1/wishlist-offers/${made.id}`).expect(404);
    await a.agent.delete(`/api/v1/wishlist-offers/${made.id}`).expect(204);
    expect(await list()).toEqual([]);
  });

  it('freezes once acquired, and goes with the wish', async () => {
    const made = (await add(offer(1000)).expect(201)).body.data;
    await a.agent.post(`/api/v1/wishlist/${wish.id}/acquire`).send({ name: 'Card' }).expect(201);
    await add(offer(1000)).expect(409);
    await a.agent.patch(`/api/v1/wishlist-offers/${made.id}`).send({ gone: true }).expect(409);
    await a.agent.delete(`/api/v1/wishlist/${wish.id}`).expect(204);
    expect(await db.wishlistOffer.count()).toBe(0);
  });
});
