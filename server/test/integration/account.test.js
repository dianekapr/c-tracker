import request from 'supertest';
import sharp from 'sharp';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ORIGIN, PASSWORD, buildApp, db, resetDb, signedIn } from './helpers.js';

let app;
let a;
let b;

beforeEach(async () => {
  await resetDb();
  app = buildApp();
  a = await signedIn(app, 'a@example.test');
  b = await signedIn(app, 'b@example.test');
});
afterAll(() => db.$disconnect());

const save = (who, data) => who.agent.patch('/api/v1/account').send(data);
const login = (email, password = PASSWORD) =>
  request(app).post('/api/v1/auth/login').set('Origin', ORIGIN).send({ email, password });

describe('account', () => {
  it('keeps a name and a username, unique whatever the case', async () => {
    const res = await save(a, { displayName: '  Ayu  ', username: ' Ayu.K ' }).expect(200);
    expect(res.body.data).toMatchObject({ displayName: 'Ayu', username: 'ayu.k', avatar: null, hasPassword: true });
    expect(res.text).not.toContain('passwordHash');
    await save(b, { displayName: '', username: 'AYU.K' }).expect(409);
    for (const username of ['ab', 'has space', 'me@here', 'x'.repeat(21)]) {
      await save(b, { displayName: '', username }).expect(422);
    }
    const cleared = await save(a, { displayName: '', username: '' }).expect(200);
    expect(cleared.body.data).toMatchObject({ displayName: null, username: null });
    expect((await b.agent.get('/api/v1/account')).body.data.username).toBeNull();
  });

  it('signs in with the username or the email', async () => {
    await save(a, { displayName: '', username: 'ayu' }).expect(200);
    expect((await login(' AYU ').expect(200)).body.data.email).toBe('a@example.test');
    await login('a@example.test').expect(200);
    await login('nobody').expect(401);
    await login('ayu', 'wrong').expect(401);
  });

  it('changes the password only with the current one, and ends other sessions', async () => {
    const other = await login('a@example.test').expect(200);
    const cookie = other.headers['set-cookie'];
    const change = (currentPassword, newPassword) =>
      a.agent.post('/api/v1/account/password').send({ currentPassword, newPassword });
    await change('wrong', 'Another-pass-1').expect(422);
    await change(PASSWORD, 'weak').expect(422);
    await change(PASSWORD, 'Another-pass-1').expect(204);
    await a.agent.get('/api/v1/account').expect(200);
    await request(app).get('/api/v1/auth/me').set('Cookie', cookie).expect(401);
    await login('a@example.test').expect(401);
    await login('a@example.test', 'Another-pass-1').expect(200);
  });

  it('lets an account without a password make one', async () => {
    await db.user.update({ where: { email: 'a@example.test' }, data: { passwordHash: null } });
    await a.agent.post('/api/v1/account/password').send({ newPassword: 'Another-pass-1' }).expect(204);
    await login('a@example.test', 'Another-pass-1').expect(200);
  });

  it('keeps a square photo private, and removes it', async () => {
    const photo = await sharp({ create: { width: 300, height: 200, channels: 3, background: '#f00' } }).png().toBuffer();
    const res = await a.agent.post('/api/v1/account/avatar').attach('file', photo, 'me.png').expect(201);
    expect(res.body.data.avatar).toEqual(expect.any(String));
    const file = await a.agent.get('/api/v1/account/avatar/file?size=thumb').expect(200);
    expect(await sharp(file.body).metadata()).toMatchObject({ width: 128, height: 128, format: 'webp' });
    await b.agent.get('/api/v1/account/avatar/file').expect(404);
    await a.agent.post('/api/v1/account/avatar').attach('file', Buffer.from('no'), 'me.png').expect(422);
    expect((await a.agent.delete('/api/v1/account/avatar').expect(200)).body.data.avatar).toBeNull();
    await a.agent.get('/api/v1/account/avatar/file').expect(404);
  });
});
