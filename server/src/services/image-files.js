import { randomUUID } from 'node:crypto';
import { buffer as toBuffer } from 'node:stream/consumers';
import { IMAGE_SIZES, ImageError, processImage } from '@archive/shared/images';
import { AppError } from '../utils/app-error.js';

// The files behind one image record: three sizes under a random key.
export function createImageFiles({ storage, logger }) {
  // A file left behind is harmless, so a failed delete must not fail the request.
  const discard = (key) =>
    storage.remove(key).catch((error) => logger.warn({ err: error, key }, 'Image not removed'));

  return {
    discard,
    async save(prefix, buffer, options) {
      let variants;
      try {
        variants = await processImage(buffer, options);
      } catch (error) {
        if (error instanceof ImageError) throw new AppError(422, 'INVALID_IMAGE', error.message);
        throw error;
      }
      // Random names: nothing from the upload reaches the file system.
      const storageKey = `${prefix}/${randomUUID()}`;
      try {
        for (const [size, { data }] of Object.entries(variants)) {
          await storage.write(`${storageKey}/${size}.webp`, data);
        }
      } catch (error) {
        await discard(storageKey);
        throw error;
      }
      const { width, height, size } = Object.values(variants).at(-1).info;
      return { storageKey, mimeType: 'image/webp', width, height, byteSize: size };
    },
    // A second set of the same files, so either record can be removed on its own.
    // Resolves to null when the originals are missing.
    async copy(from, prefix) {
      const storageKey = `${prefix}/${randomUUID()}`;
      try {
        for (const size of Object.keys(IMAGE_SIZES)) {
          const stream = await storage.read(`${from}/${size}.webp`);
          if (!stream) {
            await discard(storageKey);
            return null;
          }
          await storage.write(`${storageKey}/${size}.webp`, await toBuffer(stream));
        }
      } catch (error) {
        await discard(storageKey);
        throw error;
      }
      return storageKey;
    },
    async open(storageKey, size) {
      const stream = await storage.read(`${storageKey}/${size}.webp`);
      if (!stream) throw new AppError(404, 'NOT_FOUND', 'Image file is missing');
      return stream;
    },
  };
}
