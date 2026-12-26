import { createHash, randomBytes } from 'node:crypto';
import { hashPassword, verifyPassword } from '@archive/shared/password';
import { createUser } from '@archive/shared/users';
import { AppError } from '../utils/app-error.js';

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

// Only the hash is stored, so a leaked database holds no usable session tokens.
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export function createAuthService({ db }) {
  // Unknown emails are checked against this, so both failures take similar time.
  let dummyHash;

  async function startSession(user) {
    const token = randomBytes(32).toString('base64url');
    await db.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    await db.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
    });
    return { token, user: { id: user.id, email: user.email } };
  }

  return {
    // Sign-up is open: anyone who can reach the app can create an account.
    async register(credentials) {
      try {
        return await startSession(await createUser(db, credentials));
      } catch (error) {
        if (error.code !== 'P2002') throw error;
        throw new AppError(409, 'EMAIL_TAKEN', 'That email already has an account');
      }
    },

    async login({ email, password }) {
      const user = await db.user.findUnique({ where: { email } });
      dummyHash ??= hashPassword(randomBytes(32).toString('hex'));
      const valid = await verifyPassword(user?.passwordHash ?? (await dummyHash), password);
      if (!user || !valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
      }
      return startSession(user);
    },

    async findUser(token) {
      if (!token) return null;
      const session = await db.session.findUnique({
        where: { tokenHash: hashToken(token) },
        select: { expiresAt: true, user: { select: { id: true, email: true } } },
      });
      return session && session.expiresAt > new Date() ? session.user : null;
    },

    async logout(token) {
      if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
    },
  };
}
