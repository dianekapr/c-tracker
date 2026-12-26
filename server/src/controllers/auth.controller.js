import { SESSION_TTL_MS } from '../services/auth.service.js';

export function createAuthController({ auth, cookieName, secureCookies }) {
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: secureCookies, path: '/' };

  async function signIn(req, res, { token, user }, status = 200) {
    // Drop any earlier session held by this browser.
    await auth.logout(req.cookies[cookieName]);
    res.cookie(cookieName, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
    res.status(status).json({ data: user });
  }

  return {
    async login(req, res) {
      await signIn(req, res, await auth.login(req.valid.body));
    },
    async register(req, res) {
      await signIn(req, res, await auth.register(req.valid.body), 201);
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
