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

// Dates relative to today, so the valuation windows stay meaningful.
const daysAgo = (days) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(
    new Date(Date.now() - days * 86_400_000),
  );
const idr = (amount) => ({ amount: String(amount), currency: 'IDR' });
const body = (type, amount, extra) => ({
  type,
  price: idr(amount),
  observedOn: daysAgo(1),
  source: 'Forum',
  ...extra,
});
const send = (data, agent = a.agent) =>
  agent.post(`/api/v1/items/${item.id}/observations`).send(data);
const record = async (...args) => (await send(body(...args)).expect(201)).body.data;
const get = async (path) => (await a.agent.get(`/api/v1/items/${item.id}${path}`)).body.data;

describe('market observations', () => {
  it('values an item from what is on sale and what sold', async () => {
    await record('LISTING', 800000, { status: 'SOLD' });
    await record('LISTING', 700000, { status: 'REMOVED' });
    expect(await get('/valuation')).toMatchObject({ valueIdr: null, basis: null, sampleSize: 0 });

    await record('LISTING', 900000);
    await record('SALE', 100000);
    await record('SALE', 200000);
    expect(await get('/valuation')).toMatchObject({
      valueIdr: '200000.00',
      basis: 'RECORDED_PRICES',
      confidence: 'GOOD',
      sampleSize: 3,
      askingReference: { count: 1, medianIdr: '900000.00', averageIdr: '900000.00' },
      soldReference: { count: 2, averageIdr: '150000.00' },
    });
    await record('SALE', 600000);
    expect(await get('/valuation')).toMatchObject({ valueIdr: '400000.00', sampleSize: 4 });
  });

  it('turns a listing into a sale once, leaving the listing as history', async () => {
    const listingUrl = 'https://example.com/card';
    await record('LISTING', 500000, { listingUrl, observedOn: daysAgo(20) });
    const listing = await record('LISTING', 400000, { listingUrl, observedOn: daysAgo(2) });
    const url = `/api/v1/observations/${listing.id}/sold`;
    const sold = () => {
      const data = body('SALE', 350000, { listingUrl });
      delete data.type;
      return data;
    };
    await b.agent.post(url).send(sold()).expect(404);
    const [first, second] = await Promise.all([a.agent.post(url).send(sold()), a.agent.post(url).send(sold())]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    expect(await get('/valuation')).toMatchObject({
      valueIdr: '350000.00',
      sampleSize: 1,
      askingReference: { count: 0 },
    });
    const sale = (first.status === 201 ? first : second).body.data;
    await a.agent.post(`/api/v1/observations/${sale.id}/sold`).send(sold()).expect(409);
  });

  it('takes a listing off sale and puts it, or a sale, back on sale', async () => {
    const listingUrl = 'https://example.com/card';
    const act = (row, action, agent = a.agent) => agent.post(`/api/v1/observations/${row.id}/${action}`);
    const statuses = async () =>
      (await get('/observations')).filter((o) => !o.voidedAt).map((o) => `${o.type}:${o.status}`).sort();
    await record('LISTING', 500000, { listingUrl, observedOn: daysAgo(20) });
    const listing = await record('LISTING', 400000, { listingUrl });

    await act(listing, 'removed', b.agent).expect(404);
    await act(listing, 'removed').expect(200);
    expect(await statuses()).toEqual(['LISTING:REMOVED', 'LISTING:REMOVED']);
    await act(listing, 'relist').expect(200);
    expect(await statuses()).toEqual(['LISTING:ACTIVE', 'LISTING:ACTIVE']);

    const data = body('SALE', 350000, { listingUrl });
    delete data.type;
    const sale = (await a.agent.post(`/api/v1/observations/${listing.id}/sold`).send(data).expect(201)).body.data;
    await act(listing, 'removed').expect(409);
    await act(listing, 'relist').expect(409);
    await act(sale, 'relist').expect(200);
    expect(await statuses()).toEqual(['LISTING:ACTIVE', 'LISTING:ACTIVE']);
    expect(await get('/valuation')).toMatchObject({ valueIdr: '400000.00', soldReference: { count: 0 } });
    await act(sale, 'relist').expect(409);

    // Recorded as a sale by mistake: it becomes the listing it was.
    const mistake = await record('SALE', 900000, { listingUrl: 'https://example.com/other' });
    await act(mistake, 'relist').expect(200);
    expect(await get('/valuation')).toMatchObject({ soldReference: { count: 0 }, askingReference: { count: 2 } });
  });

  it('averages sold and on-sale prices together, each link once', async () => {
    const listingUrl = 'https://example.com/card';
    await record('LISTING', 500000, { listingUrl, observedOn: daysAgo(20) });
    await record('LISTING', 300000);
    await record('LISTING', 900000, { status: 'REMOVED' });
    expect((await get('/valuation')).marketReference).toEqual({ count: 2, sold: 0, averageIdr: '400000.00' });
    // Sold at the same link: the listing no longer counts beside its own sale.
    await record('SALE', 100000, { listingUrl });
    expect((await get('/valuation')).marketReference).toEqual({ count: 2, sold: 1, averageIdr: '200000.00' });
  });

  it('counts a repeated listing once, using its latest sighting', async () => {
    const listingUrl = 'https://example.com/card';
    await record('LISTING', 500000, { listingUrl, observedOn: daysAgo(20) });
    await record('LISTING', 400000, { listingUrl, observedOn: daysAgo(2) });
    await record('LISTING', 700000, { observedOn: daysAgo(200) });
    expect((await get('/valuation')).askingReference).toMatchObject({
      count: 1,
      medianIdr: '400000.00',
    });
    await record('LISTING', 400000, { listingUrl, status: 'REMOVED' });
    expect((await get('/valuation')).askingReference).toMatchObject({ count: 0, medianIdr: null });
  });

  it('reports monthly figures with sales and listings apart', async () => {
    const march = { observedOn: '2026-03-10' };
    await record('SALE', 100000, march);
    await record('SALE', 110000, march);
    await record('SALE', 300000, { ...march, source: 'Shop' });
    await record('LISTING', 999000, march);
    await record('SALE', 50000, { observedOn: '2026-04-01' });

    const stats = await get('/price-stats');
    expect(stats.sources).toEqual(['Forum', 'Shop']);
    expect(stats.points).toHaveLength(5);
    expect(stats.months.map((m) => [m.month, m.type, m.count])).toEqual([
      ['2026-04', 'SALE', 1],
      ['2026-03', 'SALE', 3],
      ['2026-03', 'LISTING', 1],
    ]);
    expect(stats.months[1]).toMatchObject({
      averageIdr: '170000.00',
      medianIdr: '110000.00',
      minIdr: '100000.00',
      maxIdr: '300000.00',
    });

    const filtered = await get('/price-stats?source=Forum&type=SALE&to=2026-03-31');
    expect(filtered.months).toEqual([expect.objectContaining({ count: 2 })]);
  });

  it('stores the original price and rate', async () => {
    const made = await record('SALE', 1, {
      price: { amount: '12000', currency: 'KRW', fxRate: '11.5' },
    });
    expect(made).toMatchObject({
      status: 'SOLD',
      amount: '12000.00',
      currency: 'KRW',
      amountIdr: '138000.00',
    });
    const rate = (await a.agent.get('/api/v1/fx/last-rate?currency=KRW')).body.data;
    expect(rate.fxRate).toBe('11.50000000');
  });

  it('edits a listing and drops a voided sale from every figure', async () => {
    const listing = await record('LISTING', 500000);
    const edited = (
      await a.agent
        .patch(`/api/v1/observations/${listing.id}`)
        .send({ status: 'SOLD', type: 'SALE' })
        .expect(200)
    ).body.data;
    expect(edited).toMatchObject({ type: 'LISTING', status: 'SOLD', amountIdr: '500000.00' });

    const sale = await record('SALE', 100000);
    await a.agent.post(`/api/v1/observations/${sale.id}/void`).expect(200);
    expect((await get('/valuation')).valueIdr).toBeNull();
    expect((await get('/price-stats?type=SALE')).months).toEqual([]);
    expect(await get('/observations')).toHaveLength(2);
    await a.agent.patch(`/api/v1/observations/${sale.id}`).send({ notes: 'x' }).expect(409);
  });

  it('rejects bad input', async () => {
    await send(body('SALE', 0)).expect(422);
    await send(body('SALE', 1, { observedOn: '2999-01-01' })).expect(422);
    await send(body('SALE', 1, { source: ' ' })).expect(422);
    await send(body('LISTING', 1, { listingUrl: 'javascript:alert(1)' })).expect(422);
    await send(body('OFFER', 1)).expect(422);
    expect(await db.marketObservation.count()).toBe(0);
  });

  it('hides observations from other users', async () => {
    const made = await record('SALE', 100000);
    await send(body('SALE', 1), b.agent).expect(404);
    for (const path of ['observations', 'valuation', 'price-stats']) {
      await b.agent.get(`/api/v1/items/${item.id}/${path}`).expect(404);
    }
    await b.agent.patch(`/api/v1/observations/${made.id}`).send({ notes: 'x' }).expect(404);
    await b.agent.post(`/api/v1/observations/${made.id}/void`).expect(404);
  });
});
