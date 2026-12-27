// Finds image folders that no database record points to, left behind by a failed
// upload or delete. Photos of removed items still have records, so they stay.
//
// Losing a photo is permanent, so nothing is deleted outright: folders are moved
// to trash/<date>/ and only that is emptied, 30 days later.
const ROOTS = ['items', 'wishlist', 'avatars'];
const DAY = 86_400_000;
export const GRACE_HOURS = 24; // an upload writes its files before its record
export const TRASH_DAYS = 30;
const SAFE_ORPHANS = 10;

export class SweepRefused extends Error {}

export async function sweepFiles({ db, storage, logger, now = new Date(), dryRun = false }) {
  // Newest change in each image folder, e.g. items/<itemId>/<imageId>.
  const folders = new Map();
  for (const root of ROOTS) {
    for (const { key, modifiedAt } of await storage.list(root)) {
      const folder = key.slice(0, key.lastIndexOf('/'));
      if (!(folders.get(folder) > modifiedAt)) folders.set(folder, modifiedAt);
    }
  }

  // Read after listing, so an image recorded meanwhile is seen as used.
  const select = { select: { storageKey: true } };
  const avatars = await db.user.findMany({
    where: { avatarKey: { not: null } },
    select: { avatarKey: true },
  });
  const used = new Set([
    ...[
      ...(await db.collectionItemImage.findMany(select)),
      ...(await db.wishlistImage.findMany(select)),
    ].map((image) => image.storageKey),
    ...avatars.map((user) => user.avatarKey),
  ]);
  const cutoff = new Date(now - GRACE_HOURS * 3_600_000);
  const orphans = [...folders]
    .filter(([folder, modifiedAt]) => !used.has(folder) && modifiedAt < cutoff)
    .map(([folder]) => folder);

  // Signs of the wrong or an empty database rather than real leftovers.
  if (orphans.length && !used.size) {
    throw new SweepRefused('The database lists no images at all, so nothing was moved');
  }
  if (orphans.length > SAFE_ORPHANS && orphans.length > folders.size / 2) {
    throw new SweepRefused(
      `${orphans.length} of ${folders.size} folders look unused, so nothing was moved`,
    );
  }

  const today = now.toISOString().slice(0, 10);
  if (!dryRun) {
    for (const folder of orphans) await storage.move(folder, `trash/${today}/${folder}`);
  }

  const expiry = new Date(now - TRASH_DAYS * DAY).toISOString().slice(0, 10);
  const expired = new Set(
    (await storage.list('trash'))
      .map(({ key }) => key.split('/')[1])
      .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date < expiry),
  );
  if (!dryRun) {
    for (const date of expired) await storage.remove(`trash/${date}`);
  }

  const result = { checked: folders.size, moved: orphans.length, emptied: expired.size, dryRun };
  if (orphans.length) logger.info({ folders: orphans, dryRun }, 'Unused image folders');
  return result;
}
