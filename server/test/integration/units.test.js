import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, resetDb, signedIn } from './helpers.js';

let a;
let b;
let group;
let kai;
let sehun;
let chen;
let unit;
let categoryId;

const post = (agent, path, body) => agent.post(`/api/v1${path}`).send(body);
const make = async (path, body) => (await post(a.agent, path, body).expect(201)).body.data;
const item = (extra) => ({ name: 'Card', categoryId, groupId: group.id, activity: 'UNIT', unitId: unit.id, ...extra });

beforeEach(async () => {
  await resetDb();
  const app = buildApp();
  a = await signedIn(app, 'a@example.test');
  b = await signedIn(app, 'b@example.test');
  group = await make('/groups', { name: 'EXO' });
  [kai, sehun, chen] = await Promise.all(
    ['KAI', 'SEHUN', 'CHEN'].map((name) => make(`/groups/${group.id}/members`, { name })),
  );
  unit = await make(`/groups/${group.id}/units`, { name: 'EXO-KASE', memberIds: [kai.id, sehun.id] });
  categoryId = (await a.agent.get('/api/v1/categories')).body.data[0].id;
});
afterAll(() => db.$disconnect());

describe('sub-units', () => {
  it('are listed under their group, with members that are not copied', async () => {
    const [listed] = (await b.agent.get('/api/v1/groups')).body.data;
    expect(listed.members).toHaveLength(3);
    expect(listed.units).toMatchObject([{ name: 'EXO-KASE', canEdit: false }]);
    expect(listed.units[0].memberIds.sort()).toEqual([kai.id, sehun.id].sort());
  });

  it('have one name per group, and only the creator changes them', async () => {
    await post(b.agent, `/groups/${group.id}/units`, { name: ' exo-kase ' }).expect(409);
    await b.agent.patch(`/api/v1/units/${unit.id}`).send({ name: 'x' }).expect(403);
    await b.agent.delete(`/api/v1/units/${unit.id}`).expect(403);
    const changed = await a.agent
      .patch(`/api/v1/units/${unit.id}`)
      .send({ name: 'EXO-KASE', memberIds: [chen.id] })
      .expect(200);
    expect(changed.body.data.memberIds).toEqual([chen.id]);
  });

  it('take only members of their own group', async () => {
    const other = await make('/groups', { name: 'Other' });
    const stranger = await make(`/groups/${other.id}/members`, { name: 'X' });
    await post(a.agent, `/groups/${group.id}/units`, { name: 'U', memberIds: [stranger.id] }).expect(422);
    await post(a.agent, '/items', item({ groupId: other.id })).expect(422);
  });

  it('file items and wishes, keeping the member inside the unit', async () => {
    await post(a.agent, '/items', item({ memberId: chen.id })).expect(422);
    const filed = await make('/items', item({ memberId: kai.id }));
    expect(filed.unit).toEqual({ id: unit.id, name: 'EXO-KASE' });
    const found = await a.agent.get('/api/v1/items?q=kase').expect(200);
    expect(found.body.data).toHaveLength(1);
    const byUnit = await a.agent.get(`/api/v1/items?unit=${unit.id}`).expect(200);
    expect(byUnit.body.data).toHaveLength(1);

    // Leaving unit activity drops the unit.
    const solo = await a.agent.patch(`/api/v1/items/${filed.id}`).send({ activity: 'SOLO' }).expect(200);
    expect(solo.body.data.unit).toBeNull();

    const wish = await make('/wishlist', item({}));
    expect(wish.unit.name).toBe('EXO-KASE');
    const listed = async (query) => (await a.agent.get(`/api/v1/wishlist?${query}`).expect(200)).body.data.length;
    expect(await listed(`group=${group.id}&unit=${unit.id}`)).toBe(1);
    expect(await listed(`group=${group.id}&member=${kai.id}`)).toBe(0);
    const got = await make(`/wishlist/${wish.id}/acquire`, { name: 'Got' });
    expect(got.unit.id).toBe(unit.id);
    await a.agent.delete(`/api/v1/units/${unit.id}`).expect(409);
  });

  it('keep their releases apart, and go with an unused group', async () => {
    const era = await make(`/groups/${group.id}/eras`, { name: 'Unit album', unitId: unit.id });
    await post(a.agent, '/items', item({ activity: 'GROUP', unitId: null, eraId: era.id })).expect(422);
    await make('/items', item({ eraId: era.id, name: 'Kept' }));
    const spare = await make('/groups', { name: 'Spare' });
    await make(`/groups/${spare.id}/units`, { name: 'Spare unit' });
    await a.agent.delete(`/api/v1/groups/${spare.id}`).expect(204);
  });
});
