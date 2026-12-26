// Look at the scheduled jobs, or run one now without waiting for its time.
//   npm run jobs -- status
//   npm run jobs -- run sweep-files --dry-run
import { JOBS, MAINTENANCE_QUEUE } from '@archive/shared/queues';
import { Queue } from 'bullmq';
import { createConnection } from './connection.js';
import { db, env, logger, storage } from './context.js';
import { cleanupSessions } from './jobs/cleanup-sessions.js';
import { sweepFiles } from './jobs/sweep-files.js';

const [command, name] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const dryRun = process.argv.includes('--dry-run');

async function status() {
  const connection = createConnection(env.REDIS_URL, logger);
  const queue = new Queue(MAINTENANCE_QUEUE, { connection });
  try {
    await connection.ping();
    for (const job of await queue.getJobSchedulers()) {
      const next = new Date(job.next).toLocaleString('en-GB', { timeZone: env.APP_TIMEZONE });
      console.log(`${job.key}: next run ${next} (${env.APP_TIMEZONE})`);
    }
    console.log(await queue.getJobCounts('waiting', 'active', 'delayed', 'completed', 'failed'));
    for (const job of await queue.getFailed(0, 4)) {
      console.log(`failed: ${job.name} after ${job.attemptsMade} attempts: ${job.failedReason}`);
    }
  } finally {
    await queue.close();
    connection.disconnect();
  }
}

try {
  if (command === 'status') {
    await status();
  } else if (command === 'run' && name === JOBS.sessions) {
    if (dryRun) throw new Error(`${JOBS.sessions} has no --dry-run`);
    console.log(await cleanupSessions({ db }));
  } else if (command === 'run' && name === JOBS.files) {
    console.log(await sweepFiles({ db, storage, logger, dryRun }));
  } else {
    console.log(`Usage: npm run jobs -- status | run <${Object.values(JOBS).join('|')}> [--dry-run]`);
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
