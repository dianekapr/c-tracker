import { ImageError, processImage } from '@archive/shared/images';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

const picture = (width, height) =>
  sharp({ create: { width, height, channels: 3, background: '#7794ae' } });

describe('processImage', () => {
  it('makes three WebP sizes without metadata', async () => {
    const source = await picture(3000, 1500)
      .jpeg()
      .withExif({ IFD0: { Copyright: 'private-marker' } })
      .toBuffer();
    const variants = await processImage(source);
    expect(variants.thumb.info.width).toBe(320);
    expect(variants.card.info.width).toBe(720);
    expect(variants.full.info.width).toBe(2000);
    const meta = await sharp(variants.full.data).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.exif).toBeUndefined();
  });

  it('turns a rotated photo upright', async () => {
    const source = await picture(400, 200).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    const { full } = await processImage(source);
    expect([full.info.width, full.info.height]).toEqual([200, 400]);
  });

  it('rejects other file types, whatever they are called', async () => {
    await expect(processImage(Buffer.from('<?php echo 1;'))).rejects.toThrow(ImageError);
    await expect(processImage(await picture(10, 10).gif().toBuffer())).rejects.toThrow(/JPEG/);
  });

  it('rejects images with too many pixels', async () => {
    const huge = await picture(8000, 6000).png().toBuffer();
    await expect(processImage(huge)).rejects.toThrow(ImageError);
  });
});
