import pino from 'pino';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';

const up = async () => {};
const down = async () => {
  throw new Error('connection refused at secret-host');
};

const build = (checks) =>
  createApp({
    logger: pino({ level: 'silent' }),
    clientOrigin: 'http://localhost:3000',
    checks: { database: up, cache: up, ...checks },
  });

describe('health', () => {
  it('reports live without touching services', async () => {
    const res = await request(build({ database: down, cache: down })).get('/api/v1/health/live');
    expect(res.status).toBe(200);
  });

  it('is ok when both services answer', async () => {
    const res = await request(build()).get('/api/v1/health/ready');
    expect(res.body.data).toEqual({ status: 'ok', checks: { database: 'up', cache: 'up' } });
  });

  it('stays available but degraded without Redis', async () => {
    const res = await request(build({ cache: down })).get('/api/v1/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('degraded');
  });

  it('returns 503 without PostgreSQL and leaks no error detail', async () => {
    const res = await request(build({ database: down })).get('/api/v1/health/ready');
    expect(res.status).toBe(503);
    expect(res.text).not.toContain('secret-host');
  });
});

describe('errors', () => {
  it('uses the error envelope for unknown routes', async () => {
    const res = await request(build()).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects malformed JSON as a client error', async () => {
    const res = await request(build())
      .post('/api/v1/nope')
      .set('Origin', 'http://localhost:3000')
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });
});

describe('environment', () => {
  it('names missing variables', () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
  });
});

describe('request limits', () => {
  const limited = () =>
    createApp({
      logger: pino({ level: 'silent' }),
      clientOrigin: 'http://localhost:3000',
      checks: { database: async () => {}, cache: async () => {} },
      requestsPerMinute: 3,
    });

  it('caps requests per address but not health checks', async () => {
    const app = limited();
    for (let i = 0; i < 3; i++) await request(app).get('/api/v1/nope').expect(404);
    await request(app).get('/api/v1/nope').expect(429);
    await request(app).get('/api/v1/health/live').expect(200);
  });

  it('refuses a NUL character in the address', async () => {
    await request(limited()).get('/api/v1/items?q=a%00b').expect(400);
  });
});
