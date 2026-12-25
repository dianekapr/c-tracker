import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb } from '@archive/shared/db';
import { createLogger } from '@archive/shared/logger';
import { createLocalStorage } from '@archive/shared/storage';
import { env } from './config/env.js';

// What the worker and the command-line tool both need.
const root = fileURLToPath(new URL('../..', import.meta.url));

export { env };
export const logger = createLogger({ name: 'worker', level: env.LOG_LEVEL });
export const db = createDb(env.DATABASE_URL);
export const storage = createLocalStorage(path.resolve(root, env.STORAGE_DIR));
