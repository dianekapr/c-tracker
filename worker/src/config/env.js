import { z } from 'zod';

const schema = z.object({
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  STORAGE_DIR: z.string().min(1).default('storage'),
  APP_TIMEZONE: z.string().default('Asia/Jakarta'),
});

export const env = schema.parse(process.env);
