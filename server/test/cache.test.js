import { describe, expect, it, vi } from 'vitest';
import { createCache } from '../src/services/cache.service.js';

const logger = { warn: vi.fn() };

// Enough of ioredis for the cache, with a switch to simulate an outage.
function fakeRedis() {
  const store = new Map();
  const redis = {
    down: false,
    async get(key) {
      if (redis.down) throw new Error('down');
      return store.get(key) ?? null;
    },
    async set(key, value) {
      if (redis.down) throw new Error('down');
      store.set(key, value);
    },
    async incr(key) {
      if (redis.down) throw new Error('down');
      store.set(key, String(Number(store.get(key) ?? 0) + 1));
    },
  };
  return redis;
}

const counter = () => {
  let calls = 0;
  return async () => ({ calls: ++calls });
};

describe('cache', () => {
  it('reuses a result until that user writes', async () => {
    const cache = createCache({ redis: fakeRedis(), logger });
    const compute = counter();
    expect(await cache.wrap('u1', 'x', compute)).toEqual({ calls: 1 });
    expect(await cache.wrap('u1', 'x', compute)).toEqual({ calls: 1 });
    await cache.invalidate('u2');
    expect(await cache.wrap('u1', 'x', compute)).toEqual({ calls: 1 });
    await cache.invalidate('u1');
    expect(await cache.wrap('u1', 'x', compute)).toEqual({ calls: 2 });
  });

  it('computes directly when Redis is missing or down', async () => {
    const compute = counter();
    expect(await createCache({ logger }).wrap('u', 'x', compute)).toEqual({ calls: 1 });
    const redis = fakeRedis();
    redis.down = true;
    expect(await createCache({ redis, logger }).wrap('u', 'x', compute)).toEqual({ calls: 2 });
  });

  it('does not serve old figures after an invalidation that failed', async () => {
    const redis = fakeRedis();
    const cache = createCache({ redis, logger });
    const compute = counter();
    await cache.wrap('u', 'x', compute);
    redis.down = true;
    await cache.invalidate('u');
    redis.down = false;
    expect(await cache.wrap('u', 'x', compute)).toEqual({ calls: 2 });
  });
});
