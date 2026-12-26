import { z } from 'zod';

const schema = z.object({
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  STORAGE_DIR: z.string().min(1).default('storage'),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  // Only for s3. Empty values count as unset.
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z.string().optional(),
  APP_TIMEZONE: z.string().default('Asia/Jakarta'),
});

export const env = schema.parse(process.env);
