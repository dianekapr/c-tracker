import { randomUUID } from 'node:crypto';
import { ImageError, processImage } from '@archive/shared/images';
import { AppError } from '../utils/app-error.js';

// The files behind one image record: three sizes under a random key.
export function createImageFiles({ storage, logger }) {
  // A file left behind is harmless, so a failed delete must not fail the request.
  const discard = (key) =>
    storage.remove(key).catch((error) => logger.warn({ err: error, key }, 'Image not removed'));

  return {
    discard,
    async save(prefix, buffer) {
      let variants;
      try {
        variants = await processImage(buffer);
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
      const { width, height, size } = variants.full.info;
      return { storageKey, mimeType: 'image/webp', width, height, byteSize: size };
    },
    async open(storageKey, size) {
      const stream = await storage.read(`${storageKey}/${size}.webp`);
      if (!stream) throw new AppError(404, 'NOT_FOUND', 'Image file is missing');
      return stream;
    },
  };
}
