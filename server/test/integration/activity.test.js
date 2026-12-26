import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, resetDb, signedIn } from './helpers.js';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

async function setUp() {
  const { agent } = await signedIn(buildApp(), 'a@example.test');
  const make = async (path, body) => (await agent.post(`/api/v1${path}`).send(body).expect(201)).body.data;
  const group = await make('/groups', { name: 'G' });
  const one = await make(`/groups/${group.id}/members`, { name: 'One' });
  const two = await make(`/groups/${group.id}/members`, { name: 'Two' });
  const solo = await make(`/groups/${group.id}/eras`, { name: 'Solo album', memberId: one.id });
  const category = await db.category.findUnique({ where: { slug: 'photocard' } });
  const item = { name: 'Card', categoryId: category.id, groupId: group.id };
  return { agent, make, group, one, two, solo, category, item };
}

describe('activity', () => {
  it('defaults to group and can be filtered', async () => {
    const { agent, make, one, item } = await setUp();
    expect((await make('/items', item)).activity).toBe('GROUP');
    await make('/items', { ...item, memberId: one.id, activity: 'SOLO' });
    const res = await agent.get('/api/v1/items?activity=SOLO').expect(200);
    expect(res.body.data.map((i) => i.activity)).toEqual(['SOLO']);
  });

  it('needs a member for solo work, except for a soloist', async () => {
    const { agent, make, category, item } = await setUp();
    await agent.post('/api/v1/items').send({ ...item, activity: 'SOLO' }).expect(422);
    await agent
      .post('/api/v1/wishlist')
      .send({ name: 'W', categoryId: category.id, groupId: item.groupId, activity: 'SOLO' })
      .expect(422);
    const alone = await make('/groups', { name: 'Alone', isSoloist: true });
    await make('/items', { ...item, groupId: alone.id, activity: 'SOLO' });
  });

  it('keeps a solo release with its member', async () => {
    const { agent, make, group, one, two, solo, item } = await setUp();
    await make('/items', { ...item, memberId: one.id, activity: 'SOLO', eraId: solo.id });
    await agent
      .post('/api/v1/items')
      .send({ ...item, memberId: two.id, activity: 'SOLO', eraId: solo.id })
      .expect(422);
    const other = await make('/groups', { name: 'Other' });
    await agent.post(`/api/v1/groups/${other.id}/eras`).send({ name: 'x', memberId: one.id }).expect(422);
    const [listed] = (await agent.get('/api/v1/groups')).body.data.filter((g) => g.id === group.id);
    expect(listed.eras[0].memberId).toBe(one.id);
  });

  it('carries the activity from a wish into the collection', async () => {
    const { agent, make, one, category, item } = await setUp();
    const wish = await make('/wishlist', {
      name: 'W', categoryId: category.id, groupId: item.groupId, memberId: one.id, activity: 'SOLO',
    });
    const res = await agent.post(`/api/v1/wishlist/${wish.id}/acquire`).send({ name: 'W' });
    expect(res.body.data.activity).toBe('SOLO');
  });
});
