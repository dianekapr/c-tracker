import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

// The storage adapter on any S3-compatible service. Same methods and behaviour
// as the local one, so nothing else changes.
export function createS3Storage({
  bucket,
  region,
  endpoint,
  accessKeyId,
  secretAccessKey,
  forcePathStyle = false,
}) {
  const missing = Object.entries({ S3_BUCKET: bucket, S3_REGION: region })
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length) throw new Error(`Missing storage settings: ${missing.join(', ')}`);

  const client = new S3Client({
    region,
    forcePathStyle,
    ...(endpoint && { endpoint }),
    // Without keys the SDK uses the machine's own role or profile.
    ...(accessKeyId && { credentials: { accessKeyId, secretAccessKey } }),
  });
  const send = (Command, input) => client.send(new Command({ Bucket: bucket, ...input }));

  async function list(prefix) {
    const found = [];
    let token;
    do {
      const page = await send(ListObjectsV2Command, {
        Prefix: `${prefix}/`,
        ContinuationToken: token,
      });
      for (const object of page.Contents ?? []) {
        found.push({ key: object.Key, modifiedAt: object.LastModified });
      }
      token = page.NextContinuationToken;
    } while (token);
    return found;
  }

  // A key may name one object or a whole "folder" of them.
  const under = async (key) => [key, ...(await list(key)).map((object) => object.key)];

  return {
    list,
    async write(key, buffer) {
      await send(PutObjectCommand, { Key: key, Body: buffer, ContentType: 'image/webp' });
    },
    // Resolves to null when the object is missing.
    async read(key) {
      try {
        return (await send(GetObjectCommand, { Key: key })).Body;
      } catch (error) {
        if (error.name === 'NoSuchKey') return null;
        throw error;
      }
    },
    async remove(key) {
      for (const name of await under(key)) await send(DeleteObjectCommand, { Key: name });
    },
    async move(from, to) {
      const inside = await list(from);
      const names = inside.length ? inside.map((object) => object.key) : [from];
      for (const name of names) {
        await send(CopyObjectCommand, {
          Key: to + name.slice(from.length),
          CopySource: `${bucket}/${name.split('/').map(encodeURIComponent).join('/')}`,
        });
        await send(DeleteObjectCommand, { Key: name });
      }
    },
  };
}
