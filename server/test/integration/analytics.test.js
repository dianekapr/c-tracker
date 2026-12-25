import { createRedis } from '@archive/shared/redis';
import { once } from 'node:events';
import pino from 'pino';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, resetDb, signedIn } from './helpers.js';

const redis = createRedis(process.env.REDIS_URL, pino({ level: 'silent' }));
let a;
let b;
let groupId;
let categoryId;

beforeAll(() => once(redis, 'ready'));
beforeEach(async () => {
  await resetDb();
  const app = buildApp({ redis });
  a = await signedIn(app, 'a@example.test');
  b = await signedIn(app, 'b@example.test');
  groupId = (await a.agent.post('/api/v1/groups').send({ name: 'Group' })).body.data.id;
  categoryId = (await a.agent.get('/api/v1/categories')).body.data[0].id;
});
afterAll(async () => {
  redis.disconnect();
  await db.$disconnect();
});

const daysAgo = (days) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(
    new Date(Date.now() - days * 86_400_000),
  );
const post = (path, body) => a.agent.post(`/api/v1${path}`).send(body).expect(201);
const item = async (name) =>
  (await post('/items', { name, categoryId, groupId })).body.data.id;
const buy = (id, amount, days) =>
  post(`/items/${id}/purchases`, {
    purchasedOn: daysAgo(days),
    costs: [{ kind: 'ITEM', amount: String(amount), currency: 'IDR' }],
  });
const sale = (id, amount, days) =>
  post(`/items/${id}/observations`, {
    type: 'SALE',
    price: { amount: String(amount), currency: 'IDR' },
    observedOn: daysAgo(days),
    source: 'Forum',
  });
const dashboard = async (agent = a.agent) =>
  (await agent.get('/api/v1/dashboard').expect(200)).body.data;
const reports = async () => (await a.agent.get('/api/v1/reports').expect(200)).body.data;

describe('dashboard and reports', () => {
  it('compares value and cost only where both are known', async () => {
    const both = await item('Both');
    await buy(both, 100000, 100);
    await sale(both, 150000, 5);
    await buy(await item('Cost only'), 40000, 10);
    await sale(await item('Value only'), 70000, 5);
    await item('Neither');

    expect((await dashboard()).totals).toMatchObject({
      items: 4,
      costed: 2,
      valued: 2,
      matched: 1,
      costIdr: '140000.00',
      valueIdr: '220000.00',
      gainIdr: '50000.00',
      gainPercent: '50.0',
    });
    expect((await dashboard(b.agent)).totals).toMatchObject({
      items: 0,
      costIdr: null,
      valueIdr: null,
      gainIdr: null,
    });
  });

  it('omits the percentage for gifts and forgets removed items', async () => {
    const gift = await item('Gift');
    await buy(gift, 0, 3);
    await sale(gift, 50000, 2);
    expect((await dashboard()).totals).toMatchObject({ gainIdr: '50000.00', gainPercent: null });
    await a.agent.delete(`/api/v1/items/${gift}`).expect(204);
    expect((await dashboard()).totals).toMatchObject({ items: 0, valueIdr: null });
  });

  it('serves from the cache until a write through the API', async () => {
    const id = await item('Card');
    expect((await dashboard()).totals.items).toBe(1);
    // A change behind the API's back is not seen: this answer is cached.
    await db.collectionItem.update({ where: { id }, data: { deletedAt: new Date() } });
    expect((await dashboard()).totals.items).toBe(1);
    await item('Another');
    expect((await dashboard()).totals.items).toBe(1);
    expect((await dashboard()).recentItems.map((row) => row.name)).toEqual(['Another']);
  });

  it('refreshes price summaries after a price is recorded', async () => {
    const id = await item('Card');
    const stats = async () =>
      (await a.agent.get(`/api/v1/items/${id}/price-stats`)).body.data.months;
    expect(await stats()).toEqual([]);
    await sale(id, 1000, 1);
    expect(await stats()).toHaveLength(1);
    await b.agent.get(`/api/v1/items/${id}/price-stats`).expect(404);
  });

  it('reports spending, value by month end and price changes', async () => {
    const up = await item('Up');
    const down = await item('Down');
    await buy(up, 100000, 100);
    await buy(down, 100000, 1);
    await sale(up, 100000, 75);
    await sale(up, 150000, 1);
    await sale(down, 200000, 75);
    await sale(down, 100000, 1);
    await sale(await item('One month only'), 5, 1);

    const report = await reports();
    expect(report.spending).toHaveLength(12);
    expect(report.spending.reduce((sum, row) => sum + Number(row.amountIdr), 0)).toBe(200000);
    expect(report.increases).toMatchObject([
      { name: 'Up', changeIdr: '50000.00', changePercent: '50.0' },
    ]);
    expect(report.decreases).toMatchObject([{ name: 'Down', changeIdr: '-100000.00' }]);
    // Today: median of the sales within 90 days, for both purchased items.
    expect(report.valueHistory.at(-1)).toMatchObject({
      items: 2,
      valued: 2,
      valueIdr: '275000.00',
      paidIdr: '200000.00',
    });
    expect(report.valueHistory[0]).toMatchObject({ items: 0, valueIdr: null });
    expect(report.withoutPurchase).toBe(1);
    expect(report.mostValuable[0].name).toBe('Down');
    await a.agent.get('/api/v1/reports?months=7').expect(422);
  });
});
