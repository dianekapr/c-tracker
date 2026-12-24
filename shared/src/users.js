import { hashPassword, MIN_PASSWORD_LENGTH } from './password.js';

export async function createUser(db, { email, password }) {
  const normalized = String(email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error('Enter a valid email address');
  if (String(password ?? '').length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password needs at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  return db.user.create({
    data: { email: normalized, passwordHash: await hashPassword(password) },
    select: { id: true, email: true },
  });
}
