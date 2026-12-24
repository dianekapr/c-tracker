import { AppError } from '../utils/app-error.js';

export function requireAuth({ auth, cookieName }) {
  return async (req, res, next) => {
    const user = await auth.findUser(req.cookies[cookieName]);
    if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue');
    req.user = user;
    next();
  };
}
