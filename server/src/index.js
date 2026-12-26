import { fileURLToPath } from 'node:url';
import { createDb } from '@archive/shared/db';
import { createLogger } from '@archive/shared/logger';
import { createRedis } from '@archive/shared/redis';
import { createStorage } from '@archive/shared/storage';
import { createApp } from './app.js';
import { loadEnv } from './config/env.js';

const env = loadEnv();
const logger = createLogger({ name: 'api', level: env.LOG_LEVEL });
const db = createDb(env.DATABASE_URL);
const redis = createRedis(env.REDIS_URL, logger);

const root = fileURLToPath(new URL('../..', import.meta.url));
const storage = await createStorage(env, root);

const app = createApp({
  logger,
  clientOrigin: env.CLIENT_ORIGIN,
  db,
  storage,
  redis,
  timeZone: env.APP_TIMEZONE,
  production: env.NODE_ENV === 'production',
  trustProxy: env.TRUST_PROXY,
  musicbrainzContact: env.MUSICBRAINZ_CONTACT,
  checks: {
    database: () => db.$queryRaw`SELECT 1`,
    cache: () => redis.ping(),
  },
});

const server = app.listen(env.API_PORT, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'API could not start');
    process.exit(1);
  }
  logger.info(`API listening on port ${env.API_PORT}`);
});

function shutdown(signal) {
  logger.info(`${signal} received, shutting down`);
  server.close(async () => {
    redis.disconnect();
    await db.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
