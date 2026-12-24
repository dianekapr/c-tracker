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

  it('hides one user’s records from another', async () => {
    const app = buildApp();
    const a = await signedIn(app, 'a@example.test');
    const b = await signedIn(app, 'b@example.test');
    const group = await newGroup(a.agent);
    const member = (
      await a.agent.post(`/api/v1/groups/${group.id}/members`).send({ name: 'M' })
    ).body.data;

    expect((await b.agent.get('/api/v1/groups')).body.data).toEqual([]);
    await b.agent.patch(`/api/v1/groups/${group.id}`).send({ name: 'x' }).expect(404);
    await b.agent.delete(`/api/v1/groups/${group.id}`).expect(404);
    await b.agent.post(`/api/v1/groups/${group.id}/members`).send({ name: 'x' }).expect(404);
    await b.agent.patch(`/api/v1/members/${member.id}`).send({ name: 'x' }).expect(404);
    await b.agent.delete(`/api/v1/members/${member.id}`).expect(404);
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
