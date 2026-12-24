const TIMEOUT_MS = 2500;

async function isUp(check) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS);
  });
  try {
    await Promise.race([check(), timeout]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// PostgreSQL is required. Redis only caches, so losing it degrades the service.
export async function getReadiness({ database, cache }) {
  const [databaseUp, cacheUp] = await Promise.all([isUp(database), isUp(cache)]);
  return {
    status: !databaseUp ? 'unavailable' : cacheUp ? 'ok' : 'degraded',
    checks: { database: databaseUp ? 'up' : 'down', cache: cacheUp ? 'up' : 'down' },
  };
}
