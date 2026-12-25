import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, resetDb, signedIn } from './helpers.js';

let a;
let b;
let item;

beforeEach(async () => {
  await resetDb();
  const app = buildApp();
  a = await signedIn(app, 'a@example.test');
  b = await signedIn(app, 'b@example.test');
  const group = (await a.agent.post('/api/v1/groups').send({ name: 'Group' })).body.data;
  const [category] = (await a.agent.get('/api/v1/categories')).body.data;
  item = (
    await a.agent
      .post('/api/v1/items')
      .send({ name: 'Card', categoryId: category.id, groupId: group.id })
      .expect(201)
  ).body.data;
});
afterAll(() => db.$disconnect());

const krw = { kind: 'ITEM', amount: '10000', currency: 'KRW', fxRate: '11.5' };
const shipping = { kind: 'SHIPPING', amount: '20000', currency: 'IDR' };
const purchase = (extra) => ({ purchasedOn: '2026-01-10', costs: [krw, shipping], ...extra });
const add = (body, agent = a.agent) =>
  agent.post(`/api/v1/items/${item.id}/purchases`).send(body);
const current = async () => (await a.agent.get(`/api/v1/items/${item.id}`).expect(200)).body.data;

describe('purchases', () => {
  it('stores original amounts and adds every line into the cost', async () => {
    expect((await current()).costIdr).toBeNull();
    const { data } = (await add(purchase({ seller: 'Shop' })).expect(201)).body;
    expect(data.totalIdr).toBe('135000.00');
    expect(data.costs[0]).toMatchObject({
      currency: 'KRW',
      amount: '10000.00',
      fxRate: '11.50000000',
      amountIdr: '115000.00',
    });
    expect(await current()).toMatchObject({ costIdr: '135000.00', acquiredOn: '2026-01-10' });
  });

  it('keeps every purchase and treats a gift as zero', async () => {
    await add(purchase({ costs: [{ kind: 'ITEM', amount: '0', currency: 'IDR' }] })).expect(201);
    expect((await current()).costIdr).toBe('0.00');
    await add(purchase({ purchasedOn: '2025-12-01' })).expect(201);
    expect(await current()).toMatchObject({ costIdr: '135000.00', acquiredOn: '2025-12-01' });
    const list = (await a.agent.get(`/api/v1/items/${item.id}/purchases`)).body.data;
    expect(list).toHaveLength(2);
  });

  it('does not recalculate money when only details change', async () => {
    const made = (
      await add(
        purchase({
          costs: [{ kind: 'ITEM', amount: '15000', currency: 'KRW', amountIdr: '173111' }],
        }),
      )
    ).body.data;
    const edited = (
      await a.agent.patch(`/api/v1/purchases/${made.id}`).send({ notes: 'hi' }).expect(200)
    ).body.data;
    expect(edited.costs).toEqual(made.costs);
    expect(edited.notes).toBe('hi');

    const repriced = (
      await a.agent
        .patch(`/api/v1/purchases/${made.id}`)
        .send({ costs: [shipping, { ...krw, amount: '1000' }] })
        .expect(200)
    ).body.data;
    expect(repriced.totalIdr).toBe('31500.00');
  });

  it('keeps a voided purchase but stops counting and editing it', async () => {
    const made = (await add(purchase())).body.data;
    await a.agent.post(`/api/v1/purchases/${made.id}/void`).expect(200);
    expect(await current()).toMatchObject({ costIdr: null, acquiredOn: null });
    const list = (await a.agent.get(`/api/v1/items/${item.id}/purchases`)).body.data;
    expect(list[0].voidedAt).not.toBeNull();
    await a.agent.patch(`/api/v1/purchases/${made.id}`).send({ notes: 'x' }).expect(409);
  });

  it('rejects bad input and writes nothing', async () => {
    await add(purchase({ costs: [shipping] })).expect(422);
    await add(purchase({ costs: [krw, krw] })).expect(422);
    await add(purchase({ costs: [{ ...krw, amount: 10000 }] })).expect(422);
    await add(purchase({ costs: [{ ...krw, fxRate: '' }] })).expect(422);
    await add(purchase({ purchasedOn: '2999-01-01' })).expect(422);
    expect(await db.purchase.count()).toBe(0);
  });

  it('suggests the latest rate for a currency', async () => {
    const rate = async (agent) =>
      (await agent.get('/api/v1/fx/last-rate?currency=KRW').expect(200)).body.data;
    expect(await rate(a.agent)).toBeNull();
    await add(purchase());
    expect(await rate(a.agent)).toEqual({ fxRate: '11.50000000', date: '2026-01-10' });
    expect(await rate(b.agent)).toBeNull();
  });

  it('hides purchases from other users', async () => {
    const made = (await add(purchase())).body.data;
    await add(purchase(), b.agent).expect(404);
    await b.agent.get(`/api/v1/items/${item.id}/purchases`).expect(404);
    await b.agent.patch(`/api/v1/purchases/${made.id}`).send({ notes: 'x' }).expect(404);
    await b.agent.post(`/api/v1/purchases/${made.id}/void`).expect(404);
  });
});
