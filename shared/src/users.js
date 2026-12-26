import { hashPassword, isStrongPassword, PASSWORD_RULE } from './password.js';

export async function createUser(db, { email, password }) {
  const normalized = String(email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error('Enter a valid email address');
  if (!isStrongPassword(String(password ?? ''))) throw new Error(PASSWORD_RULE);
  return db.user.create({
    data: { email: normalized, passwordHash: await hashPassword(password) },
    select: { id: true, email: true },
  });
}

// Signs the user out everywhere, so a changed password also ends stolen sessions.
export async function setPassword(db, { email, password }) {
  const normalized = String(email ?? '').trim().toLowerCase();
  if (!isStrongPassword(String(password ?? ''))) throw new Error(PASSWORD_RULE);
  const user = await db.user.findUnique({ where: { email: normalized }, select: { id: true } });
  if (!user) throw new Error('No account with that email');
  const passwordHash = await hashPassword(password);
  const [, { count }] = await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash } }),
    db.session.deleteMany({ where: { userId: user.id } }),
  ]);
  return { email: normalized, sessionsEnded: count };
}
