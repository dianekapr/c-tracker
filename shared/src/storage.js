import { createReadStream } from 'node:fs';
import { access, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Storage adapter: write, read and remove. An S3 version with the same three
// methods replaces this in Phase 8.
export function createLocalStorage(root) {
  const base = path.resolve(root);
  const resolve = (key) => {
    const file = path.resolve(base, key);
    if (!file.startsWith(base + path.sep)) throw new Error('Invalid storage key');
    return file;
  };

  return {
    async write(key, buffer) {
      const file = resolve(key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, buffer);
    },
    // Resolves to null when the file is missing.
    async read(key) {
      const file = resolve(key);
      try {
        await access(file);
      } catch {
        return null;
      }
      return createReadStream(file);
    },
    async remove(key) {
      await rm(resolve(key), { recursive: true, force: true });
    },
  };
}
