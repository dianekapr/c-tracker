import { createLogger } from '@archive/shared/logger';
import { createRedis } from '@archive/shared/redis';
import { env } from './config/env.js';

// Phase 1: only proves the worker runs on its own and reaches Redis.
// BullMQ queues and processors are added in Phase 7.
const logger = createLogger({ name: 'worker', level: env.LOG_LEVEL });
const redis = createRedis(env.REDIS_URL, logger);
const keepAlive = setInterval(() => {}, 60_000);

function shutdown(signal) {
  logger.info(`${signal} received, shutting down`);
  clearInterval(keepAlive);
  redis.disconnect();
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
