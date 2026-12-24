import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

// Prisma 7 connects through a driver adapter; `pg` manages the connection pool.
export function createDb(connectionString) {
  const adapter = new PrismaPg({ connectionString, connectionTimeoutMillis: 2000 });
  return new PrismaClient({ adapter });
}
