import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, resetDb, signedIn } from './helpers.js';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const newGroup = async (agent, name = 'Test group') =>
  (await agent.post('/api/v1/groups').send({ name }).expect(201)).body.data;

describe('taxonomy', () => {
  it('requires a session', async () => {
    await request(buildApp()).get('/api/v1/groups').expect(401);
    await request(buildApp()).get('/api/v1/categories').expect(401);
  });

  it('has the six categories', async () => {
    const { agent } = await signedIn(buildApp(), 'a@example.test');
    const res = await agent.get('/api/v1/categories').expect(200);
    expect(res.body.meta.total).toBe(6);
  });

  it('creates a group with members and eras, and refuses duplicates', async () => {
    const { agent } = await signedIn(buildApp(), 'a@example.test');
    const group = await newGroup(agent);
    await agent.post(`/api/v1/groups/${group.id}/members`).send({ name: 'M' }).expect(201);
    await agent.post(`/api/v1/groups/${group.id}/eras`).send({ name: 'E' }).expect(201);
    await agent.post('/api/v1/groups').send({ name: 'Test group' }).expect(409);
    const [listed] = (await agent.get('/api/v1/groups')).body.data;
    expect(listed.members).toHaveLength(1);
    expect(listed.eras).toHaveLength(1);
  });

  it('shares the catalog, and lets only the creator change an entry', async () => {
    const app = buildApp();
    const a = await signedIn(app, 'a@example.test');
    const b = await signedIn(app, 'b@example.test');
    const group = await newGroup(a.agent, 'EXO');
    const add = async (agent, kind, name) =>
      agent.post(`/api/v1/groups/${group.id}/${kind}`).send({ name });
    const member = (await add(a.agent, 'members', 'Kai').then((r) => r)).body.data;

    // B sees it at once, without being told who added it.
    const listed = (await b.agent.get('/api/v1/groups')).body.data;
    expect(listed).toMatchObject([
      { name: 'EXO', canEdit: false, inCollection: false, members: [{ name: 'Kai', canEdit: false }] },
    ]);
    expect(JSON.stringify(listed)).not.toContain(a.user.id);
    expect(JSON.stringify(listed)).not.toContain('createdById');

    // Another spelling is the same name, for everyone.
    await b.agent.post('/api/v1/groups').send({ name: '  exo ' }).expect(409);
    expect((await add(b.agent, 'members', ' KAI  ')).status).toBe(409);
    expect((await add(b.agent, 'members', 'Sehun')).status).toBe(201);

    await b.agent.patch(`/api/v1/groups/${group.id}`).send({ name: 'x' }).expect(403);
    await b.agent.delete(`/api/v1/groups/${group.id}`).expect(403);
    await b.agent.patch(`/api/v1/members/${member.id}`).send({ name: 'x' }).expect(403);
    await b.agent.delete(`/api/v1/members/${member.id}`).expect(403);

    // The creator renames; the id and its members stay.
    await a.agent.patch(`/api/v1/groups/${group.id}`).send({ name: 'EXO-K' }).expect(200);
    const renamed = (await b.agent.get('/api/v1/groups')).body.data;
    expect(renamed).toMatchObject([{ id: group.id, name: 'EXO-K' }]);
    expect(renamed[0].members).toHaveLength(2);

    // B's member keeps A's group from being deleted.
    await a.agent.delete(`/api/v1/groups/${group.id}`).expect(409);
  });

  it('keeps an entry another account uses, and its creator’s account can go', async () => {
    const app = buildApp();
    const a = await signedIn(app, 'a@example.test');
    const b = await signedIn(app, 'b@example.test');
    const group = await newGroup(a.agent);
    const member = (
      await a.agent.post(`/api/v1/groups/${group.id}/members`).send({ name: 'M' })
    ).body.data;
    const category = await db.category.findUnique({ where: { slug: 'photocard' } });
    const item = (
      await b.agent
        .post('/api/v1/items')
        .send({ name: 'card', categoryId: category.id, groupId: group.id, memberId: member.id })
        .expect(201)
    ).body.data;

    await a.agent.delete(`/api/v1/members/${member.id}`).expect(409);
    await a.agent.delete(`/api/v1/groups/${group.id}`).expect(409);
    await b.agent.delete(`/api/v1/items/${item.id}`).expect(204);
    // A removed item is kept, so it still needs its group.
    await a.agent.delete(`/api/v1/groups/${group.id}`).expect(409);

    await db.user.delete({ where: { id: a.user.id } });
    expect((await b.agent.get('/api/v1/groups')).body.data).toMatchObject([
      { name: 'Test group', canEdit: false },
    ]);
  });

  it('deletes an unused group along with the creator’s own entries', async () => {
    const { agent } = await signedIn(buildApp(), 'a@example.test');
    const group = await newGroup(agent);
    const member = (
      await agent.post(`/api/v1/groups/${group.id}/members`).send({ name: 'M' })
    ).body.data;
    await agent.post(`/api/v1/groups/${group.id}/eras`).send({ name: 'E', memberId: member.id }).expect(201);
    // A member with a solo release is kept until the release goes.
    await agent.delete(`/api/v1/members/${member.id}`).expect(409);
    await agent.delete(`/api/v1/groups/${group.id}`).expect(204);
    expect(await db.member.count()).toBe(0);
    expect(await db.era.count()).toBe(0);
  });

  it('never shows one account’s records to another', async () => {
    const app = buildApp();
    const a = await signedIn(app, 'a@example.test');
    const b = await signedIn(app, 'b@example.test');
    const group = await newGroup(a.agent);
    const category = await db.category.findUnique({ where: { slug: 'album' } });
    const base = { name: 'private', categoryId: category.id, groupId: group.id };
    const post = async (url, body) => (await a.agent.post(`/api/v1${url}`).send(body).expect(201)).body.data;
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#000000' } })
      .png()
      .toBuffer();
    const upload = async (url) =>
      (await a.agent.post(`/api/v1${url}`).field('role', 'MAIN').attach('file', png, 'p.png').expect(201))
        .body.data;

    const item = await post('/items', { ...base, notes: 'secret' });
    const wish = await post('/wishlist', base);
    const image = await upload(`/items/${item.id}/images`);
    const wishImage = await upload(`/wishlist/${wish.id}/images`);
    await post(`/items/${item.id}/purchases`, {
      purchasedOn: '2026-02-01',
      costs: [{ kind: 'ITEM', amount: '5', currency: 'IDR' }],
    });
    await post(`/items/${item.id}/observations`, {
      type: 'SALE',
      price: { amount: '5', currency: 'IDR' },
      observedOn: '2026-02-01',
      source: 'Forum',
    });

    // B shares the group, and even uses it, yet reaches none of A's records.
    await b.agent.post('/api/v1/items').send({ ...base, name: 'mine' }).expect(201);
    for (const url of [
      `/items/${item.id}`,
      `/items/${item.id}/purchases`,
      `/items/${item.id}/observations`,
      `/items/${item.id}/valuation`,
      `/items/${item.id}/price-stats`,
      `/images/${image.id}/file`,
      `/wishlist/${wish.id}`,
      `/wishlist-images/${wishImage.id}/file`,
    ]) {
      await a.agent.get(`/api/v1${url}`).expect(200);
      await b.agent.get(`/api/v1${url}`).expect(404);
    }
    const seen = (await b.agent.get(`/api/v1/items?group=${group.id}`)).body.data;
    expect(seen.map((i) => i.name)).toEqual(['mine']);
    expect((await b.agent.get('/api/v1/wishlist')).body.data).toEqual([]);
    expect((await b.agent.get('/api/v1/groups')).body.data[0]).toMatchObject({
      inCollection: true,
      inWishlist: false,
    });
  });

  it('refuses to delete a member or group that items use', async () => {
    const { user, agent } = await signedIn(buildApp(), 'a@example.test');
    const group = await newGroup(agent);
    const member = (
      await agent.post(`/api/v1/groups/${group.id}/members`).send({ name: 'M' })
    ).body.data;
    const category = await db.category.findUnique({ where: { slug: 'photocard' } });
    await db.collectionItem.create({
      data: {
        userId: user.id,
        catalogNo: 1,
        categoryId: category.id,
        groupId: group.id,
        memberId: member.id,
        name: 'card',
      },
    });
    await agent.delete(`/api/v1/members/${member.id}`).expect(409);
    await agent.delete(`/api/v1/groups/${group.id}`).expect(409);
  });
});
