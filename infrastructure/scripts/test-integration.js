// Runs the database tests against a separate "<name>_test" database.
import { execFileSync } from 'node:child_process';
import pg from 'pg';

const url = new URL(process.env.DATABASE_URL);
const name = `${url.pathname.slice(1)}_test`;
if (!/^[a-z0-9_]+$/.test(name)) throw new Error('Unexpected database name');

const admin = new pg.Client({ connectionString: url.href });
await admin.connect();
const found = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
if (!found.rowCount) await admin.query(`CREATE DATABASE ${name}`);
await admin.end();

url.pathname = `/${name}`;
const env = { ...process.env, DATABASE_URL: url.href };
const run = (args) => execFileSync('npm', args, { env, stdio: 'inherit' });

try {
  run(['run', 'db:deploy']);
  run(['run', 'test:integration', '-w', 'server']);
  run(['run', 'test:integration', '-w', 'worker']);
} catch {
  process.exitCode = 1;
}
