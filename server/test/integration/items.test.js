import { readdirSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, resetDb, signedIn, storageDir } from './helpers.js';

let app;
let a;
let group;
let categories;

const png = () =>
  sharp({ create: { width: 60, height: 90, channels: 3, background: '#d98679' } })
    .png()
    .toBuffer();

beforeEach(async () => {
  await resetDb();
  app = buildApp();
  a = await signedIn(app, 'a@example.test');
  const created = (await a.agent.post('/api/v1/groups').send({ name: 'Group' })).body.data;
  await a.agent.post(`/api/v1/groups/${created.id}/members`).send({ name: 'Mina' });
  group = (await a.agent.get('/api/v1/groups')).body.data[0];
  const list = (await a.agent.get('/api/v1/categories')).body.data;
  categories = Object.fromEntries(list.map((c) => [c.slug, c.id]));
});
afterAll(() => db.$disconnect());

const body = (extra) => ({
  name: 'Blue card',
  categoryId: categories.photocard,
  groupId: group.id,
  ...extra,
});
const create = async (extra, agent = a.agent) =>
  (await agent.post('/api/v1/items').send(body(extra)).expect(201)).body.data;
const list = async (query = '') => (await a.agent.get(`/api/v1/items${query}`).expect(200)).body;
const names = async (query) => (await list(query)).data.map((item) => item.name);

const buy = (itemId, amount, purchasedOn) =>
  db.purchase.create({
    data: {
      itemId,
      purchasedOn: new Date(purchasedOn),
      costs: {
        create: {
          kind: 'ITEM',
          amount,
          amountIdr: amount,
          currency: 'IDR',
          fxRate: 1,
          fxBasis: 'RATE',
        },
      },
    },
  });

describe('item CRUD', () => {
  it('numbers items in order, also when created together', async () => {
    const made = await Promise.all([create(), create(), create()]);
    expect(made.map((i) => i.catalogNo).sort()).toEqual([1, 2, 3]);
  });

  it('keeps unit items memberless and only category attributes', async () => {
    const item = await create({
      activity: 'UNIT',
      memberId: '',
      attributes: { widthMm: '55', pages: 9, cardType: ' Lucky draw ' },
    });
    expect(item.member).toBeNull();
    expect(item.attributes).toEqual({ widthMm: 55, cardType: 'Lucky draw' });
    expect(item.valuation).toEqual({
      valueIdr: null,
      confidence: null,
      sampleSize: 0,
      newestSaleOn: null,
    });
    expect(item.costIdr).toBeNull();
  });

  it('refuses a member from another group on create and update', async () => {
    const other = (await a.agent.post('/api/v1/groups').send({ name: 'Other' })).body.data;
    const memberId = group.members[0].id;
    await a.agent.post('/api/v1/items').send(body({ groupId: other.id, memberId })).expect(422);
    const item = await create({ memberId });
    await a.agent.patch(`/api/v1/items/${item.id}`).send({ groupId: other.id }).expect(422);
  });

  it('edits without touching purchases', async () => {
    const item = await create();
    await buy(item.id, 50000, '2026-01-05');
    const res = await a.agent
      .patch(`/api/v1/items/${item.id}`)
      .send({ name: 'Renamed', isFavorite: true })
      .expect(200);
    expect(res.body.data).toMatchObject({ name: 'Renamed', costIdr: '50000.00' });
  });

  it('soft deletes and keeps history', async () => {
    const item = await create();
    await buy(item.id, 50000, '2026-01-05');
    await a.agent.delete(`/api/v1/items/${item.id}`).expect(204);
    await a.agent.get(`/api/v1/items/${item.id}`).expect(404);
    expect((await list()).meta.total).toBe(0);
    expect(await db.purchase.count()).toBe(1);
  });

  it('hides items from other users', async () => {
    const item = await create();
    const b = await signedIn(app, 'b@example.test');
    await b.agent.get(`/api/v1/items/${item.id}`).expect(404);
    await b.agent.patch(`/api/v1/items/${item.id}`).send({ name: 'x' }).expect(404);
    await b.agent.delete(`/api/v1/items/${item.id}`).expect(404);
    expect((await b.agent.get('/api/v1/items')).body.meta.total).toBe(0);
    // The group is shared, so B may file an item under it, apart from A's.
    await b.agent.post('/api/v1/items').send(body()).expect(201);
    expect((await b.agent.get('/api/v1/items')).body.meta.total).toBe(1);
    expect((await list()).meta.total).toBe(1);
  });
});

describe('listing', () => {
  beforeEach(async () => {
    const cheap = await create({ name: 'Alpha', memberId: group.members[0].id, condition: 'MINT' });
    const dear = await create({ name: 'Bravo 100%', isFavorite: true });
    await create({ name: 'Charlie', categoryId: categories.album });
    await buy(cheap.id, 10000, '2026-03-01');
    await buy(dear.id, 90000, '2026-01-01');
  });

  it('searches names and members, treating wildcards as text', async () => {
    expect(await names('?q=mina')).toEqual(['Alpha']);
    expect(await names('?q=100%25')).toEqual(['Bravo 100%']);
    expect(await names('?q=%25')).toEqual(['Bravo 100%']);
    expect(await names("?q=' OR 1=1 --")).toEqual([]);
  });

  it('filters', async () => {
    expect(await names('?category=album')).toEqual(['Charlie']);
    expect(await names('?favorite=true')).toEqual(['Bravo 100%']);
    expect(await names('?condition=MINT')).toEqual(['Alpha']);
    expect(await names(`?member=${group.members[0].id}`)).toEqual(['Alpha']);
    expect(await names('?priceMin=50000')).toEqual(['Bravo 100%']);
    expect(await names('?acquiredFrom=2026-02-01')).toEqual(['Alpha']);
    expect(await names('?priceBasis=value&priceMin=0')).toEqual([]);
  });

  it('sorts with unknown values last in both directions', async () => {
    expect(await names('?sort=cost&order=asc')).toEqual(['Alpha', 'Bravo 100%', 'Charlie']);
    expect(await names('?sort=cost&order=desc')).toEqual(['Bravo 100%', 'Alpha', 'Charlie']);
    expect(await names('?sort=name&order=asc')).toEqual(['Alpha', 'Bravo 100%', 'Charlie']);
    expect(await names('?sort=acquired&order=asc')).toEqual(['Bravo 100%', 'Alpha', 'Charlie']);
  });

  it('paginates', async () => {
    const res = await list('?page=2&pageSize=2&sort=name&order=asc');
    expect(res.data.map((i) => i.name)).toEqual(['Charlie']);
    expect(res.meta).toEqual({ total: 3, page: 2, pageSize: 2, pageCount: 2 });
    await a.agent.get('/api/v1/items?pageSize=1000').expect(422);
  });
});

describe('images', () => {
  const upload = (itemId, role, buffer, agent = a.agent) =>
    agent
      .post(`/api/v1/items/${itemId}/images`)
      .field('role', role)
      .attach('file', buffer, 'x.png');
  const folders = (itemId) => readdirSync(path.join(storageDir, 'items', itemId));

  it('keeps front and back on one item, and replaces a side', async () => {
    const item = await create();
    await upload(item.id, 'FRONT', await png()).expect(201);
    await upload(item.id, 'BACK', await png()).expect(201);
    await upload(item.id, 'FRONT', await png()).expect(201);
    const detail = (await a.agent.get(`/api/v1/items/${item.id}`)).body.data;
    expect(detail.images.map((i) => i.role).sort()).toEqual(['BACK', 'FRONT']);
    expect(folders(item.id)).toHaveLength(2);
    expect(detail.coverImageId).toBe(detail.images.find((i) => i.role === 'FRONT').id);
    expect(detail.frontImageId).toBe(detail.coverImageId);
    expect(detail.backImageId).toBe(detail.images.find((i) => i.role === 'BACK')?.id ?? null);
  });

  it('serves a file to its owner only', async () => {
    const item = await create();
    const image = (await upload(item.id, 'FRONT', await png())).body.data;
    const url = `/api/v1/images/${image.id}/file?size=thumb`;
    const res = await a.agent.get(url).expect(200);
    expect(res.headers['content-type']).toBe('image/webp');
    expect(res.headers['cache-control']).toMatch(/private/);
    const b = await signedIn(app, 'b@example.test');
    await b.agent.get(url).expect(404);
    await b.agent.delete(`/api/v1/images/${image.id}`).expect(404);
    await upload(item.id, 'BACK', await png(), b.agent).expect(404);
  });

  it('rejects wrong types, sizes and roles', async () => {
    const item = await create();
    await upload(item.id, 'FRONT', Buffer.from('not an image')).expect(422);
    await upload(item.id, 'MAIN', await png()).expect(422);
    await upload(item.id, 'FRONT', Buffer.alloc(10 * 1024 * 1024 + 1)).expect(413);
    expect(await db.collectionItemImage.count()).toBe(0);
  });

  it('converts image roles when the category changes', async () => {
    const item = await create();
    await upload(item.id, 'FRONT', await png());
    await upload(item.id, 'BACK', await png());
    const res = await a.agent
      .patch(`/api/v1/items/${item.id}`)
      .send({ categoryId: categories.album })
      .expect(200);
    expect(res.body.data.images.map((i) => i.role).sort()).toEqual(['ADDITIONAL', 'MAIN']);
  });

  it('removes the row and the files', async () => {
    const item = await create();
    const image = (await upload(item.id, 'FRONT', await png())).body.data;
    await a.agent.delete(`/api/v1/images/${image.id}`).expect(204);
    expect(folders(item.id)).toEqual([]);
  });
});
