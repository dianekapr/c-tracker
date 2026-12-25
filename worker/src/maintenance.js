import { JOBS, MAINTENANCE_QUEUE } from '@archive/shared/queues';
import { Queue, UnrecoverableError, Worker } from 'bullmq';
import { cleanupSessions } from './jobs/cleanup-sessions.js';
import { SweepRefused, sweepFiles } from './jobs/sweep-files.js';

export const RETRY = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 30_000 }, // 30s, 1m, 2m, 4m
  removeOnComplete: { count: 100 },
  removeOnFail: { count: 500 },
};

export const SCHEDULES = [
  { name: JOBS.sessions, pattern: '0 * * * *' }, // hourly
  { name: JOBS.files, pattern: '30 3 * * *' }, // 03:30 every night
];

export const createHandlers = ({ db, storage, logger }) => ({
  [JOBS.sessions]: () => cleanupSessions({ db }),
  [JOBS.files]: async () => {
    try {
      return await sweepFiles({ db, storage, logger });
    } catch (error) {
      // Trying again would not change the answer; a person has to look.
      if (error instanceof SweepRefused) throw new UnrecoverableError(error.message);
      throw error;
    }
  },
});

// Runs scheduled jobs from one queue, with retries and a log line for each.
export function createMaintenance({ connection, handlers, logger, prefix, schedules = SCHEDULES }) {
  const options = { connection, ...(prefix && { prefix }) };
  const queue = new Queue(MAINTENANCE_QUEUE, { ...options, defaultJobOptions: RETRY });
  const worker = new Worker(
    MAINTENANCE_QUEUE,
    (job) => {
      const handler = handlers[job.name];
      if (!handler) throw new UnrecoverableError(`Unknown job: ${job.name}`);
      return handler(job);
    },
    options,
  );

  const context = (job) => ({ job: job?.name, id: job?.id, attempt: job?.attemptsMade });
  worker.on('completed', (job, result) => logger.info({ ...context(job), result }, 'Job done'));
  worker.on('failed', (job, error) => {
    // finishedOn is only set once no attempts remain.
    const final = Boolean(job?.finishedOn);
    logger[final ? 'error' : 'warn'](
      { ...context(job), err: error },
      final ? 'Job failed' : 'Job failed, will retry',
    );
  });
  // Connection trouble is logged by the connection itself.
  worker.on('error', (error) => logger.debug({ err: error }, 'Worker error'));
  queue.on('error', (error) => logger.debug({ err: error }, 'Queue error'));

  return {
    queue,
    worker,
    // Safe to repeat: a schedule is updated in place, never duplicated.
    async schedule(timeZone) {
      for (const { name, pattern } of schedules) {
        await queue.upsertJobScheduler(name, { pattern, tz: timeZone }, { name, opts: RETRY });
      }
    },
    async close() {
      await worker.close();
      await queue.close();
    },
  };
}
