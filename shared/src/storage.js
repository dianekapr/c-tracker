import { createReadStream } from 'node:fs';
import { access, mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Storage adapter: write, read, remove, list and move. An S3 version with the
// same methods can replace this.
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
    // Every file below a prefix, as { key, modifiedAt }. Keys use "/".
    async list(prefix) {
      let entries;
      try {
        entries = await readdir(resolve(prefix), { recursive: true, withFileTypes: true });
      } catch (error) {
        if (error.code === 'ENOENT') return [];
        throw error;
      }
      return Promise.all(
        entries
          .filter((entry) => entry.isFile())
          .map(async (entry) => {
            const file = path.join(entry.parentPath, entry.name);
            const key = path.relative(base, file).split(path.sep).join('/');
            return { key, modifiedAt: (await stat(file)).mtime };
          }),
      );
    },
    // Moves a file or a whole folder.
    async move(from, to) {
      const target = resolve(to);
      await mkdir(path.dirname(target), { recursive: true });
      await rename(resolve(from), target);
    },
  };
}
