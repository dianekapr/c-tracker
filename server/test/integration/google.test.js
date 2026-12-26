import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, db, ORIGIN, PASSWORD, resetDb, signedIn } from './helpers.js';

// Stands in for Google: the "code" names the person signing in.
const people = {
  new: { id: 'g-new', email: 'new@example.test', emailVerified: true },
  owner: { id: 'g-owner', email: 'owner@example.test', emailVerified: true },
  twin: { id: 'g-twin', email: 'new@example.test', emailVerified: true },
  unverified: { id: 'g-un', email: 'un@example.test', emailVerified: false },
};
const google = {
  start: () => ({ url: 'https://accounts.example.test/auth', state: 'st', verifier: 'ver' }),
  profile: async (code, verifier) => {
    if (verifier !== 'ver' || !people[code]) throw new Error('bad code');
    return people[code];
  },
};
const app = buildApp({ google });

async function googleSignIn(code, agent = request.agent(app)) {
  await agent.get('/api/v1/auth/google').expect(302);
  const res = await agent.get(`/api/v1/auth/google/callback?state=st&code=${code}`).expect(302);
  return { agent, to: res.headers.location };
}

describe('Google sign-in', () => {
  beforeEach(resetDb);
  afterAll(() => db.$disconnect());

  it('creates an account once and signs in again with the same Google id', async () => {
    const first = await googleSignIn('new');
    expect(first.to).toBe(`${ORIGIN}/`);
    const { body } = await first.agent.get('/api/v1/auth/me').expect(200);
    expect(body.data.email).toBe('new@example.test');

    const again = await googleSignIn('new');
    expect((await again.agent.get('/api/v1/auth/me').expect(200)).body.data.id).toBe(body.data.id);
    expect(await db.user.count()).toBe(1);

    // No password was set, so password sign-in stays closed.
    await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'new@example.test', password: PASSWORD })
      .expect(401);

    expect((await googleSignIn('twin')).to).toContain('error=google_taken');
  });

  it('connects to a password account only after that password', async () => {
    const { user } = await signedIn(app, 'owner@example.test');
    const { agent, to } = await googleSignIn('owner');
    expect(to).toContain('error=google_link');
    await agent.get('/api/v1/auth/me').expect(401);
    expect(await db.authAccount.count()).toBe(0);

    const login = (password) =>
      agent.post('/api/v1/auth/login').set('Origin', ORIGIN).send({ email: user.email, password });
    await login('Wrong-password-1').expect(401);
    expect(await db.authAccount.count()).toBe(0);
    await login(PASSWORD).expect(200);

    const next = await googleSignIn('owner');
    expect((await next.agent.get('/api/v1/auth/me').expect(200)).body.data.id).toBe(user.id);
  });

  it('does not connect a waiting Google account to a different user', async () => {
    await signedIn(app, 'owner@example.test');
    await signedIn(app, 'other@example.test');
    const { agent } = await googleSignIn('owner');
    await agent
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'other@example.test', password: PASSWORD })
      .expect(200);
    expect(await db.authAccount.count()).toBe(0);
  });

  it('refuses unverified emails, a wrong state and a bad code', async () => {
    expect((await googleSignIn('unverified')).to).toContain('error=google_unverified');
    expect((await googleSignIn('nobody')).to).toContain('error=google_failed');
    const agent = request.agent(app);
    await agent.get('/api/v1/auth/google');
    const forged = await agent.get('/api/v1/auth/google/callback?state=other&code=new');
    expect(forged.headers.location).toContain('error=google_failed');
    const stateless = await request(app).get('/api/v1/auth/google/callback?state=st&code=new');
    expect(stateless.headers.location).toContain('error=google_failed');
    expect(await db.user.count()).toBe(0);
  });

  it('is off without credentials', async () => {
    const off = buildApp();
    expect((await request(off).get('/api/v1/auth/providers')).body.data.google).toBe(false);
    await request(off).get('/api/v1/auth/google').expect(404);
  });
});
