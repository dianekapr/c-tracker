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
