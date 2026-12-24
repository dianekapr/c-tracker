import Redis from 'ioredis';

// Commands fail at once while Redis is down instead of queueing, so callers
// can fall back to PostgreSQL. The client keeps reconnecting in the background.
export function createRedis(url, logger) {
  const redis = new Redis(url, {
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
    commandTimeout: 2000,
    retryStrategy: (attempt) => Math.min(attempt * 200, 5000),
  });

  // Log each outage once, not on every reconnect attempt.
  let down = false;
  redis.on('error', (error) => {
    if (!down) logger.warn({ reason: error.code ?? error.message }, 'Redis unavailable');
    down = true;
  });
  redis.on('ready', () => {
    logger.info('Redis connected');
    down = false;
  });

  return redis;
}
