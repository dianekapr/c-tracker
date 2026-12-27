// Cache-aside over Redis. Each user has a version number that every write
// increments, so older entries are never read again and simply expire.
// Without Redis, everything is read from PostgreSQL.
export function createCache({ redis, logger, ttlSeconds = 300 }) {
  const versionKey = (userId) => `archive:version:${userId}`;
  // Users whose invalidation failed; their cache is not trusted until it succeeds.
  const dirty = new Set();

  async function invalidate(userId) {
    if (!redis) return;
    try {
      await redis.incr(versionKey(userId));
      dirty.delete(userId);
    } catch (error) {
      dirty.add(userId);
      logger.warn({ reason: error.message }, 'Cache not invalidated');
    }
  }

  return {
    invalidate,
    async wrap(userId, name, compute) {
      if (!redis) return compute();
      let key;
      try {
        if (dirty.has(userId)) await invalidate(userId);
        if (dirty.has(userId)) return compute();
        // The second number moves when a shared catalog entry is changed.
        const version = `${(await redis.get(versionKey(userId))) ?? '0'}.${(await redis.get(versionKey('catalog'))) ?? '0'}`;
        key = `archive:cache:${userId}:${version}:${name}`;
        const hit = await redis.get(key);
        if (hit) return JSON.parse(hit);
      } catch {
        return compute();
      }
      // Stored under the version read above: a write during compute() makes
      // this entry unreachable instead of stale.
      const value = await compute();
      await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds).catch(() => {});
      return value;
    },
  };
}
