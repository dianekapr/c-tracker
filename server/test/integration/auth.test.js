import { setPassword } from '@archive/shared/users';
import { createUser } from '@archive/shared/users';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, ORIGIN, PASSWORD, resetDb, signedIn } from './helpers.js';

const email = 'a@example.test';
const login = (app, body) =>
  request(app).post('/api/v1/auth/login').set('Origin', ORIGIN).send(body);

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe('login', () => {
  it('sets an HttpOnly, SameSite cookie and stores only a token hash', async () => {
    await createUser(db, { email, password: PASSWORD });
    const res = await login(buildApp(), { email: ' A@Example.test ', password: PASSWORD });
    expect(res.status).toBe(200);
    const [cookie] = res.headers['set-cookie'];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    const token = cookie.match(/archive_session=([^;]+)/)[1];
    const session = await db.session.findFirst();
    expect(session.tokenHash).not.toBe(token);
    expect(res.text).not.toContain('passwordHash');
  });

  it('answers a wrong password and an unknown email the same way', async () => {
    await createUser(db, { email, password: PASSWORD });
    const app = buildApp();
    const wrong = await login(app, { email, password: 'nope' });
    const unknown = await login(app, { email: 'b@example.test', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('limits repeated failures', async () => {
    const app = buildApp();
    let res;
    for (let i = 0; i < 11; i += 1) res = await login(app, { email, password: 'nope' });
    expect(res.status).toBe(429);
  });

  it('validates input', async () => {
    const res = await login(buildApp(), { email: 'not-an-email' });
    expect(res.status).toBe(422);
    expect(res.body.error.details.map((d) => d.field)).toEqual(['email', 'password']);
  });

  it('rejects other origins', async () => {
    const res = await request(buildApp())
      .post('/api/v1/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ email, password: PASSWORD });
    expect(res.status).toBe(403);
  });
});

describe('sign up', () => {
  const register = (app, body) =>
    request(app).post('/api/v1/auth/register').set('Origin', ORIGIN).send(body);

  it('creates the account and signs in', async () => {
    const app = buildApp();
    const res = await register(app, { email: ' New@Example.test ', password: PASSWORD });
    expect(res.status).toBe(201);
    expect(res.body.data.email).toBe('new@example.test');
    expect(res.text).not.toContain('passwordHash');
    const me = await request(app).get('/api/v1/auth/me').set('Cookie', res.headers['set-cookie']);
    expect(me.body.data.id).toBe(res.body.data.id);
  });

  it('refuses an email that is taken, without a session', async () => {
    await createUser(db, { email, password: PASSWORD });
    const res = await register(buildApp(), { email: 'A@example.test', password: PASSWORD });
    expect(res.status).toBe(409);
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(await db.session.count()).toBe(0);
  });

  it('wants 7 characters with upper case, lower case and a number', async () => {
    const app = buildApp();
    for (const password of ['Abc123', 'abcdef1', 'ABCDEF1', 'Abcdefg']) {
      expect((await register(app, { email, password })).status).toBe(422);
    }
    expect(await db.user.count()).toBe(0);
    expect((await register(app, { email, password: 'Abcde12' })).status).toBe(201);
  });

  it('limits attempts from one address', async () => {
    const app = buildApp();
    let res;
    for (let i = 0; i < 11; i += 1) res = await register(app, { email, password: 'short' });
    expect(res.status).toBe(429);
  });
});

describe('sessions', () => {
  it('ends on logout, also for a copied cookie', async () => {
    const app = buildApp();
    await createUser(db, { email, password: PASSWORD });
    const res = await login(app, { email, password: PASSWORD });
    const cookie = res.headers['set-cookie'][0].split(';')[0];
    const me = () => request(app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect((await me()).status).toBe(200);
    await request(app).post('/api/v1/auth/logout').set('Origin', ORIGIN).set('Cookie', cookie);
    expect((await me()).status).toBe(401);
  });

  it('expires', async () => {
    const { agent } = await signedIn(buildApp(), email);
    await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await agent.get('/api/v1/auth/me')).status).toBe(401);
  });
});

describe('setPassword', () => {
  it('changes the password and ends every session', async () => {
    await resetDb();
    const app = buildApp();
    const { agent } = await signedIn(app, 'reset@example.test');
    const password = 'New-pass1';
    expect(await setPassword(db, { email: ' Reset@Example.test ', password })).toEqual({
      email: 'reset@example.test',
      sessionsEnded: 1,
    });
    await agent.get('/api/v1/auth/me').expect(401);
    const login = (value) =>
      agent.post('/api/v1/auth/login').send({ email: 'reset@example.test', password: value });
    await login(PASSWORD).expect(401);
    await login(password).expect(200);
    await expect(setPassword(db, { email: 'nobody@example.test', password })).rejects.toThrow(
      'No account',
    );
  });
});
