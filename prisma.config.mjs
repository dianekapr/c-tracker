import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile(new URL('.env', import.meta.url));
} catch (error) {
  // In containers the variables come from the environment, not a file.
  if (error.code !== 'ENOENT') throw error;
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // `prisma generate` does not need a database, so an unset URL is allowed here.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
