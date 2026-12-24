import { SESSION_TTL_MS } from '../services/auth.service.js';

export function createAuthController({ auth, cookieName, secureCookies }) {
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: secureCookies, path: '/' };

  return {
    async login(req, res) {
      const { token, user } = await auth.login(req.valid.body);
      // Drop any earlier session held by this browser.
      await auth.logout(req.cookies[cookieName]);
      res.cookie(cookieName, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
      res.json({ data: user });
    },
    async logout(req, res) {
      await auth.logout(req.cookies[cookieName]);
      res.clearCookie(cookieName, cookieOptions);
      res.status(204).end();
    },
    me(req, res) {
      res.json({ data: req.user });
    },
  };
}
