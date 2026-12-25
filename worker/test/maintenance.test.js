// Needs Redis and the test database: run with `npm run test:integration`.
import { once } from 'node:events';
import { createDb } from '@archive/shared/db';
import { JOBS } from '@archive/shared/queues';
import pino from 'pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createConnection } from '../src/connection.js';
import { cleanupSessions } from '../src/jobs/cleanup-sessions.js';
import { createHandlers, createMaintenance } from '../src/maintenance.js';

if (!new URL(process.env.DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('Run integration tests with `npm run test:integration`');
}

const logger = pino({ level: 'silent' });
const db = createDb(process.env.DATABASE_URL);
// Its own key prefix, so a running development worker never takes these jobs.
const prefix = `archive-test-${process.pid}`;
let connection;

beforeAll(() => {
  connection = createConnection(process.env.REDIS_URL, logger);
});
afterAll(async () => {
  const keys = await connection.keys(`${prefix}:*`);
  if (keys.length) await connection.del(keys);
  connection.disconnect();
  await db.$disconnect();
});

const start = (handlers, suffix) =>
  createMaintenance({ connection, logger, handlers, prefix: `${prefix}:${suffix}` });
const quick = { attempts: 3, backoff: { type: 'fixed', delay: 20 } };

describe('cleanup-sessions', () => {
  it('removes expired sessions only', async () => {
    await db.$executeRaw`TRUNCATE "User" CASCADE`;
    const user = await db.user.create({ data: { email: 'w@example.test', passwordHash: 'x' } });
    const session = (tokenHash, offset) => ({
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + offset),
    });
    await db.session.createMany({ data: [session('old', -1000), session('current', 60_000)] });
    expect(await cleanupSessions({ db })).toEqual({ deleted: 1 });
    expect((await db.session.findMany()).map((row) => row.tokenHash)).toEqual(['current']);
  });
});

describe('maintenance queue', () => {
  it('retries a failing job until it succeeds', async () => {
    let calls = 0;
    const jobs = start(
      {
        flaky: async () => {
          if (++calls < 3) throw new Error('not yet');
          return { calls };
        },
      },
      'retry',
    );
    const done = once(jobs.worker, 'completed');
    await jobs.queue.add('flaky', {}, quick);
    const [, result] = await done;
    expect(result).toEqual({ calls: 3 });
    await jobs.close();
  });

  it('does not retry a refused sweep', async () => {
    const storage = {
      list: async (root) =>
        root === 'items' ? [{ key: 'items/a/b/card.webp', modifiedAt: new Date(0) }] : [],
    };
    await db.$executeRaw`TRUNCATE "User" CASCADE`;
    const jobs = start(createHandlers({ db, storage, logger }), 'refused');
    const failed = once(jobs.worker, 'failed');
    await jobs.queue.add(JOBS.files, {}, quick);
    const [job, error] = await failed;
    expect(error.message).toContain('no images');
    expect(job.attemptsMade).toBe(1);
    expect(await job.getState()).toBe('failed');
    await jobs.close();
  });

  it('schedules each job once however often the worker starts', async () => {
    const jobs = start({}, 'schedule');
    await jobs.schedule('Asia/Jakarta');
    await jobs.schedule('Asia/Jakarta');
    const schedulers = await jobs.queue.getJobSchedulers();
    expect(schedulers.map((job) => job.key).sort()).toEqual([JOBS.sessions, JOBS.files].sort());
    await jobs.close();
  });
});
