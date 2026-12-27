import { hashPassword, verifyPassword } from '@archive/shared/password';
import { AppError } from '../utils/app-error.js';
import { PROFILE, hashToken, presentUser } from './auth.service.js';

const AVATAR = { sizes: { thumb: 128, card: 512 }, square: true };

export function createAccountService({ db, files }) {
  const find = (id, select) => db.user.findUniqueOrThrow({ where: { id }, select });

  async function get(userId) {
    const user = await find(userId, { ...PROFILE, passwordHash: true, authAccounts: true });
    return {
      ...presentUser(user),
      hasPassword: Boolean(user.passwordHash),
      google: user.authAccounts.some((account) => account.provider === 'google'),
    };
  }

  async function setAvatar(userId, avatarKey) {
    const { avatarKey: old } = await find(userId, { avatarKey: true });
    await db.user.update({ where: { id: userId }, data: { avatarKey } });
    if (old) await files.discard(old);
    return get(userId);
  }

  return {
    get,
    async update(userId, data) {
      try {
        await db.user.update({ where: { id: userId }, data });
      } catch (error) {
        if (error.code !== 'P2002') throw error;
        throw new AppError(409, 'USERNAME_TAKEN', 'That username is taken');
      }
      return get(userId);
    },
    // Ends every other session, so a changed password also ends stolen ones.
    // An account made with Google has no password yet, so none is asked for.
    async changePassword(userId, token, { currentPassword, newPassword }) {
      const { passwordHash } = await find(userId, { passwordHash: true });
      if (passwordHash && !(await verifyPassword(passwordHash, currentPassword ?? ''))) {
        // Not 401: that would read as being signed out.
        throw new AppError(422, 'WRONG_PASSWORD', 'Your current password is incorrect');
      }
      await db.$transaction([
        db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } }),
        db.session.deleteMany({ where: { userId, tokenHash: { not: hashToken(token) } } }),
      ]);
    },
    async uploadAvatar(userId, buffer) {
      const { storageKey } = await files.save(`avatars/${userId}`, buffer, AVATAR);
      return setAvatar(userId, storageKey);
    },
    removeAvatar: (userId) => setAvatar(userId, null),
    // Only ever the signed-in person's own photo.
    async openAvatar(userId, size) {
      const { avatarKey } = await find(userId, { avatarKey: true });
      if (!avatarKey) throw new AppError(404, 'NOT_FOUND', 'Image not found');
      return files.open(avatarKey, size);
    },
  };
}
