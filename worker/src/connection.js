import Redis from 'ioredis';

// Unlike the API's client, BullMQ's waits through an outage instead of failing.
export function createConnection(url, logger) {
  const connection = new Redis(url, {
    maxRetriesPerRequest: null,
    retryStrategy: (attempt) => Math.min(attempt * 200, 5000),
  });
  let down = false;
  connection.on('error', (error) => {
    if (!down) logger.warn({ reason: error.code ?? error.message }, 'Redis unavailable');
    down = true;
  });
  connection.on('ready', () => {
    logger.info('Redis connected');
    down = false;
  });
  return connection;
}
