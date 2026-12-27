import { mkdtempSync, existsSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createLocalStorage } from '@archive/shared/storage';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sweepFiles } from '../src/jobs/sweep-files.js';

const logger = { info() {} };
let root;
let storage;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'archive-sweep-'));
  storage = createLocalStorage(root);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

// A folder of one file, last changed `hours` ago.
async function folder(key, hours = 48) {
  await storage.write(`${key}/card.webp`, Buffer.from('x'));
  const time = new Date(Date.now() - hours * 3_600_000);
  utimesSync(path.join(root, key, 'card.webp'), time, time);
}
const fakeDb = (itemKeys, wishKeys = [], avatarKeys = []) => {
  const table = (keys) => ({ findMany: async () => keys.map((storageKey) => ({ storageKey })) });
  const user = { findMany: async () => avatarKeys.map((avatarKey) => ({ avatarKey })) };
  return { collectionItemImage: table(itemKeys), wishlistImage: table(wishKeys), user };
};
const exists = (key) => existsSync(path.join(root, key));
const today = new Date().toISOString().slice(0, 10);

describe('sweepFiles', () => {
  it('moves only old folders that no record uses', async () => {
    await folder('items/a/used');
    await folder('wishlist/w/used');
    await folder('items/a/orphan');
    await folder('items/a/just-uploaded', 1);
    await folder('avatars/u/used');
    const db = fakeDb(['items/a/used'], ['wishlist/w/used'], ['avatars/u/used']);

    expect(await sweepFiles({ db, storage, logger, dryRun: true })).toMatchObject({ moved: 1 });
    expect(exists('items/a/orphan')).toBe(true);

    expect(await sweepFiles({ db, storage, logger })).toMatchObject({ checked: 5, moved: 1 });
    expect(exists('items/a/orphan')).toBe(false);
    expect(exists(`trash/${today}/items/a/orphan/card.webp`)).toBe(true);
    for (const key of ['items/a/used', 'wishlist/w/used', 'items/a/just-uploaded']) {
      expect(exists(key)).toBe(true);
    }
  });

  it('empties trash only after 30 days', async () => {
    await folder('trash/2000-01-01/items/a/old');
    await folder(`trash/${today}/items/a/new`);
    expect(await sweepFiles({ db: fakeDb([]), storage, logger })).toMatchObject({ emptied: 1 });
    expect(exists('trash/2000-01-01')).toBe(false);
    expect(exists(`trash/${today}/items/a/new`)).toBe(true);
  });

  it('refuses when the database knows no images', async () => {
    await folder('items/a/one');
    await expect(sweepFiles({ db: fakeDb([]), storage, logger })).rejects.toThrow('no images');
    expect(exists('items/a/one')).toBe(true);
  });

  it('refuses when most folders look unused', async () => {
    await folder('items/a/used');
    for (let i = 0; i < 11; i++) await folder(`items/a/orphan-${i}`);
    await expect(
      sweepFiles({ db: fakeDb(['items/a/used']), storage, logger }),
    ).rejects.toThrow('11 of 12');
    expect(exists('items/a/orphan-0')).toBe(true);
  });

  it('does nothing when there is no storage yet', async () => {
    expect(await sweepFiles({ db: fakeDb([]), storage, logger })).toMatchObject({
      checked: 0,
      moved: 0,
    });
  });
});
