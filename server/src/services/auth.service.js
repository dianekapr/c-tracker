import { createHash, randomBytes } from 'node:crypto';
import { hashPassword, verifyPassword } from '@archive/shared/password';
import { createUser } from '@archive/shared/users';
import { AppError } from '../utils/app-error.js';

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const LINK_TTL_MS = 10 * 60 * 1000;

// Only the hash is stored, so a leaked database holds no usable session tokens.
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export const PROFILE = { id: true, email: true, username: true, displayName: true, avatarKey: true };

// The stored file key stays inside; its last part tells one photo from the next.
export const presentUser = ({ id, email, username, displayName, avatarKey }) => ({
  id,
  email,
  username,
  displayName,
  avatar: avatarKey?.split('/').at(-1) ?? null,
});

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

  // Google accounts that matched a password account and wait for that password.
  // Held in memory, like the rate limits: enough for a single API process.
  const pendingLinks = new Map();

  function holdLink(profile) {
    for (const [key, link] of pendingLinks) {
      // Oldest first, so this also caps how much can pile up.
      if (link.expiresAt > Date.now() && pendingLinks.size < 1000) break;
      pendingLinks.delete(key);
    }
    const key = randomBytes(32).toString('base64url');
    pendingLinks.set(key, { ...profile, expiresAt: Date.now() + LINK_TTL_MS });
    return key;
  }

  return {
    // An email match alone never opens an account: sign-up does not verify
    // emails, so whoever registered that address may not own it.
    async google(profile) {
      const account = await db.authAccount.findUnique({
        where: { provider_providerAccountId: { provider: 'google', providerAccountId: profile.id } },
        select: { user: { select: { id: true, email: true } } },
      });
      if (account) return { session: await startSession(account.user) };
      if (!profile.email || !profile.emailVerified) return { error: 'google_unverified' };

      const existing = await db.user.findUnique({
        where: { email: profile.email },
        select: { authAccounts: { where: { provider: 'google' } } },
      });
      // Another Google account already opens this one.
      if (existing?.authAccounts.length) return { error: 'google_taken' };
      if (existing) return { error: 'google_link', link: holdLink(profile) };

      const user = await db.user.create({
        data: {
          email: profile.email,
          authAccounts: { create: { provider: 'google', providerAccountId: profile.id } },
        },
        select: { id: true, email: true },
      });
      return { session: await startSession(user) };
    },

    // Called after a password sign-in, which proves the account is theirs.
    async connect(user, key) {
      const link = pendingLinks.get(key);
      if (!link || link.expiresAt <= Date.now() || link.email !== user.email) return;
      pendingLinks.delete(key);
      await db.authAccount.createMany({
        data: [{ userId: user.id, provider: 'google', providerAccountId: link.id }],
        skipDuplicates: true,
      });
    },

    // Sign-up is open: anyone who can reach the app can create an account.
    async register(credentials) {
      try {
        return await startSession(await createUser(db, credentials));
      } catch (error) {
        if (error.code !== 'P2002') throw error;
        throw new AppError(409, 'EMAIL_TAKEN', 'That email already has an account');
      }
    },

    // `email` may also be a username; a username cannot contain "@".
    async login({ email, password }) {
      const where = email.includes('@') ? { email } : { username: email };
      const user = await db.user.findUnique({ where });
      dummyHash ??= hashPassword(randomBytes(32).toString('hex'));
      const valid = await verifyPassword(user?.passwordHash ?? (await dummyHash), password);
      if (!user || !valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Email, username or password is incorrect');
      }
      return startSession(user);
    },

    async findUser(token) {
      if (!token) return null;
      const session = await db.session.findUnique({
        where: { tokenHash: hashToken(token) },
        select: { expiresAt: true, user: { select: PROFILE } },
      });
      return session && session.expiresAt > new Date() ? presentUser(session.user) : null;
    },

    async logout(token) {
      if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
    },
  };
}
