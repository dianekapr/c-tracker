import sharp from 'sharp';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const FORMATS = new Set(['jpeg', 'png', 'webp']);
export const IMAGE_SIZES = { thumb: 320, card: 720, full: 2000 };

export class ImageError extends Error {}

// The type is read from the file's bytes; its name and declared type are ignored.
// Output is re-encoded WebP, which drops EXIF data such as GPS position.
export async function processImage(buffer, { sizes = IMAGE_SIZES, square = false } = {}) {
  const input = () => sharp(buffer, { limitInputPixels: MAX_PIXELS, failOn: 'error' });
  try {
    const { format } = await input().metadata();
    if (!FORMATS.has(format)) throw new ImageError('Use a JPEG, PNG or WebP image');

    const variants = {};
    for (const [name, size] of Object.entries(sizes)) {
      variants[name] = await input()
        .rotate() // apply the camera orientation before metadata is dropped
        // A square is cropped around the busiest part, and always fills its size.
        .resize(
          square
            ? { width: size, height: size, fit: 'cover', position: 'attention' }
            : { width: size, height: size, fit: 'inside', withoutEnlargement: true },
        )
        .webp({ quality: 85 })
        .toBuffer({ resolveWithObject: true });
    }
    return variants;
  } catch (error) {
    if (error instanceof ImageError) throw error;
    throw new ImageError('This file is not a readable JPEG, PNG or WebP image');
  }
}
