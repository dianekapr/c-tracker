import { createConnection } from './connection.js';
import { db, env, logger, storage } from './context.js';
import { createHandlers, createMaintenance } from './maintenance.js';

const connection = createConnection(env.REDIS_URL, logger);
const maintenance = createMaintenance({
  connection,
  logger,
  handlers: createHandlers({ db, storage, logger }),
});

maintenance
  .schedule(env.APP_TIMEZONE)
  .then(() => logger.info('Maintenance jobs scheduled'))
  .catch((error) => logger.error({ err: error }, 'Jobs could not be scheduled'));

async function shutdown(signal) {
  logger.info(`${signal} received, shutting down`);
  // Waits for a running job, but not for ever (for example with Redis down).
  setTimeout(() => process.exit(1), 10_000).unref();
  await maintenance.close();
  connection.disconnect();
  await db.$disconnect();
  process.exit(0);
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
