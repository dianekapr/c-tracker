import { createDb } from '@archive/shared/db';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createLocalStorage } from '@archive/shared/storage';
import { createUser } from '@archive/shared/users';
import pino from 'pino';
import request from 'supertest';
import { createApp } from '../../src/app.js';

export const ORIGIN = 'http://localhost:3000';
export const PASSWORD = 'test-password-123';

// These tests erase data, so refuse anything that is not a test database.
if (!new URL(process.env.DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('Run integration tests with `npm run test:integration`');
}

export const db = createDb(process.env.DATABASE_URL);

// Categories come from a migration and are kept.
export const resetDb = () => db.$executeRaw`TRUNCATE "User" CASCADE`;

export const storageDir = mkdtempSync(path.join(tmpdir(), 'archive-test-'));

export const buildApp = (extra) =>
  createApp({
    logger: pino({ level: 'silent' }),
    clientOrigin: ORIGIN,
    checks: { database: async () => {}, cache: async () => {} },
    db,
    storage: createLocalStorage(storageDir),
    ...extra,
  });

export async function signedIn(app, email) {
  const user = await createUser(db, { email, password: PASSWORD });
  const agent = request.agent(app).set('Origin', ORIGIN);
  await agent.post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200);
  return { user, agent };
}
