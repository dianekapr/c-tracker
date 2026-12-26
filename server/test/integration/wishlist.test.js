import { readdirSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, resetDb, signedIn, storageDir } from './helpers.js';

let a;
let b;
let group;
let categoryId;

beforeEach(async () => {
  await resetDb();
  const app = buildApp();
  a = await signedIn(app, 'a@example.test');
  b = await signedIn(app, 'b@example.test');
  group = (await a.agent.post('/api/v1/groups').send({ name: 'Group' })).body.data;
  categoryId = (await a.agent.get('/api/v1/categories')).body.data[0].id;
});
afterAll(() => db.$disconnect());

const wish = async (extra) =>
  (
    await a.agent
      .post('/api/v1/wishlist')
      .send({ name: 'Dream card', categoryId, groupId: group.id, ...extra })
      .expect(201)
  ).body.data;
const acquire = (id, body, agent = a.agent) =>
  agent.post(`/api/v1/wishlist/${id}/acquire`).send({ name: 'Dream card', ...body });
const purchase = {
  purchasedOn: '2026-02-01',
  costs: [{ kind: 'ITEM', amount: '90000', currency: 'IDR' }],
};

describe('wishlist', () => {
  it('stores, changes and clears a target price', async () => {
    const made = await wish({ target: { amount: '12000', currency: 'KRW', fxRate: '11' } });
    expect(made.target.amountIdr).toBe('132000.00');
    const url = `/api/v1/wishlist/${made.id}`;
    const same = (await a.agent.patch(url).send({ status: 'SEARCHING' }).expect(200)).body.data;
    expect(same.target).toEqual(made.target);
    const cleared = (await a.agent.patch(url).send({ target: null }).expect(200)).body.data;
    expect(cleared.target).toBeNull();
    await a.agent.patch(url).send({ status: 'ACQUIRED' }).expect(422);
    await a.agent
      .patch(url)
      .send({ target: { amount: '1', currency: 'KRW', amountIdr: '11' } })
      .expect(422);
  });

  it('filters by status and name', async () => {
    await wish();
    await wish({ name: 'Other album', status: 'ORDERED' });
    const names = async (query) =>
      (await a.agent.get(`/api/v1/wishlist${query}`).expect(200)).body.data.map((w) => w.name);
    expect(await names('?status=ORDERED')).toEqual(['Other album']);
    expect(await names('?q=dream')).toEqual(['Dream card']);
    expect((await b.agent.get('/api/v1/wishlist')).body.data).toEqual([]);
  });

  it('moves a wish into the collection with its purchase, once', async () => {
    const made = await wish();
    const [first, second] = await Promise.all([
      acquire(made.id, { purchase }),
      acquire(made.id, { purchase }),
    ]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    const item = (first.status === 201 ? first : second).body.data;
    expect(item).toMatchObject({ catalogNo: 1, costIdr: '90000.00', acquiredOn: '2026-02-01' });
    expect(await db.collectionItem.count()).toBe(1);

    const after = (await a.agent.get(`/api/v1/wishlist/${made.id}`)).body.data;
    expect(after).toMatchObject({ status: 'ACQUIRED', acquiredItemId: item.id });
    await a.agent.patch(`/api/v1/wishlist/${made.id}`).send({ notes: 'x' }).expect(409);

    // Removing the wish leaves the item.
    await a.agent.delete(`/api/v1/wishlist/${made.id}`).expect(204);
    await a.agent.get(`/api/v1/items/${item.id}`).expect(200);
  });

  it('can be moved without a purchase, leaving the cost unknown', async () => {
    const made = await wish();
    expect((await acquire(made.id).expect(201)).body.data.costIdr).toBeNull();
  });

  it('changes nothing when the move fails', async () => {
    const made = await wish();
    await acquire(made.id, { purchase: { ...purchase, purchasedOn: '2999-01-01' } }).expect(422);
    expect(await db.collectionItem.count()).toBe(0);
    expect((await a.agent.get(`/api/v1/wishlist/${made.id}`)).body.data.status).toBe('WANTED');
  });

  it('takes its photos along into the collection, as separate files', async () => {
    const png = await sharp({ create: { width: 20, height: 30, channels: 3, background: '#000000' } })
      .png()
      .toBuffer();
    const album = (await a.agent.get('/api/v1/categories')).body.data.find((c) => c.slug === 'album');
    const made = await wish({ categoryId: album.id });
    const url = `/api/v1/wishlist/${made.id}`;
    for (const role of ['MAIN', 'ADDITIONAL']) {
      await a.agent.post(`${url}/images`).field('role', role).attach('file', png, 'p.png').expect(201);
    }
    const item = (await acquire(made.id).expect(201)).body.data;
    const full = (await a.agent.get(`/api/v1/items/${item.id}`).expect(200)).body.data;
    expect(full.images.map((i) => i.role)).toEqual(['MAIN', 'ADDITIONAL']);

    // Removing the wish and its files leaves the item's photos.
    await a.agent.delete(url).expect(204);
    await a.agent.get(`/api/v1/images/${full.images[0].id}/file?size=thumb`).expect(200);
  });

  it('gives a photocard only a front and a back, and anything else many photos', async () => {
    const png = await sharp({ create: { width: 20, height: 30, channels: 3, background: '#000000' } })
      .png()
      .toBuffer();
    const categories = Object.fromEntries(
      (await a.agent.get('/api/v1/categories')).body.data.map((c) => [c.slug, c.id]),
    );
    const card = await wish({ categoryId: categories.photocard });
    const upload = (id, role) =>
      a.agent.post(`/api/v1/wishlist/${id}/images`).field('role', role).attach('file', png, 'p.png');
    const roles = async () =>
      (await a.agent.get(`/api/v1/wishlist/${card.id}`)).body.data.images.map((i) => i.role).sort();

    await upload(card.id, 'FRONT').expect(201);
    await upload(card.id, 'BACK').expect(201);
    await upload(card.id, 'ADDITIONAL').expect(422);
    await upload(card.id, 'FRONT').expect(201);
    expect(await roles()).toEqual(['BACK', 'FRONT']);

    const move = (categoryId) => a.agent.patch(`/api/v1/wishlist/${card.id}`).send({ categoryId });
    await move(categories.album).expect(200);
    expect(await roles()).toEqual(['ADDITIONAL', 'MAIN']);
    await upload(card.id, 'ADDITIONAL').expect(201);
    await upload(card.id, 'ADDITIONAL').expect(201);
    await upload(card.id, 'FRONT').expect(422);
    await move(categories.photocard).expect(200);
    expect((await roles()).filter((role) => role !== 'ADDITIONAL')).toEqual(['BACK', 'FRONT']);
  });

  it('keeps reference images private and deletes their files with the wish', async () => {
    const made = await wish();
    const png = await sharp({
      create: { width: 20, height: 30, channels: 3, background: '#000000' },
    })
      .png()
      .toBuffer();
    const image = (
      await a.agent
        .post(`/api/v1/wishlist/${made.id}/images`)
        .field('role', made.category.slug === 'photocard' ? 'FRONT' : 'MAIN')
        .attach('file', png, 'ref.png')
        .expect(201)
    ).body.data;
    await a.agent.get(`/api/v1/wishlist-images/${image.id}/file`).expect(200);
    await b.agent.get(`/api/v1/wishlist-images/${image.id}/file`).expect(404);
    await b.agent.delete(`/api/v1/wishlist-images/${image.id}`).expect(404);
    await b.agent.get(`/api/v1/wishlist/${made.id}`).expect(404);
    await acquire(made.id, {}, b.agent).expect(404);

    await a.agent.delete(`/api/v1/wishlist/${made.id}`).expect(204);
    expect(readdirSync(path.join(storageDir, 'wishlist', made.id))).toEqual([]);
  });
});
