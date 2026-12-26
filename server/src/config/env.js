import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z.url(),
  APP_TIMEZONE: z.string().default('Asia/Jakarta'),
  // Relative paths start at the repository root.
  STORAGE_DIR: z.string().default('storage'),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  // Only for s3. Empty values count as unset.
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z.string().optional(),
  // A URL or email sent to MusicBrainz with artist searches, as it asks.
  MUSICBRAINZ_CONTACT: z.string().optional(),
  // From a Google Cloud OAuth client. Leave empty to hide Google sign-in.
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  // Number of reverse proxies in front of the API (1 behind Caddy).
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

// Fail at startup with the variable names, never their values.
export function loadEnv(source = process.env) {
  const result = schema.safeParse(source);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Invalid or missing environment variables: ${names}`);
  }
  return result.data;
}
