import { pipeline } from 'node:stream/promises';

export async function sendImage(res, stream) {
  // An image id never changes content; "private" keeps shared caches out.
  res.set('Cache-Control', 'private, max-age=86400, immutable');
  res.type('image/webp');
  await pipeline(stream, res);
}
