// Sessions past their expiry can no longer sign anyone in.
export async function cleanupSessions({ db, now = new Date() }) {
  const { count } = await db.session.deleteMany({ where: { expiresAt: { lt: now } } });
  return { deleted: count };
}
