// The same checks for both storage adapters. The S3 half runs only when
// S3_TEST_ENDPOINT points at a disposable S3-compatible server.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { text } from 'node:stream/consumers';
import { createLocalStorage } from '@archive/shared/storage';
import { createS3Storage } from '@archive/shared/storage-s3';
import { describe, expect, it } from 'vitest';

const adapters = {
  local: () => createLocalStorage(mkdtempSync(path.join(tmpdir(), 'archive-storage-'))),
};
if (process.env.S3_TEST_ENDPOINT) {
  adapters.s3 = () =>
    createS3Storage({
      bucket: process.env.S3_TEST_BUCKET,
      region: 'us-east-1',
      endpoint: process.env.S3_TEST_ENDPOINT,
      accessKeyId: 'test',
      secretAccessKey: 'test-secret',
      forcePathStyle: true,
    });
}

describe.each(Object.entries(adapters))('%s storage', (name, create) => {
  const run = `run-${Date.now()}`;

  it('writes, reads, lists, moves and removes', async () => {
    const storage = create();
    const folder = `${run}/items/a/b`;
    expect(await storage.read(`${folder}/card.webp`)).toBeNull();
    expect(await storage.list(run)).toEqual([]);

    await storage.write(`${folder}/card.webp`, Buffer.from('card'));
    await storage.write(`${folder}/thumb.webp`, Buffer.from('thumb'));
    expect(await text(await storage.read(`${folder}/card.webp`))).toBe('card');
    const listed = await storage.list(run);
    expect(listed.map((file) => file.key).sort()).toEqual([
      `${folder}/card.webp`,
      `${folder}/thumb.webp`,
    ]);
    expect(listed[0].modifiedAt).toBeInstanceOf(Date);

    await storage.move(folder, `${run}/trash/b`);
    expect(await storage.read(`${folder}/card.webp`)).toBeNull();
    expect(await text(await storage.read(`${run}/trash/b/card.webp`))).toBe('card');

    await storage.remove(`${run}/trash`);
    expect(await storage.list(run)).toEqual([]);
    await storage.remove(`${run}/nothing-here`);
  });
});
