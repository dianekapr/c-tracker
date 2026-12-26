import { LINK_TTL_MS, SESSION_TTL_MS } from '../services/auth.service.js';
import { AppError } from '../utils/app-error.js';

export function createAuthController({ auth, cookieName, secureCookies, google, clientOrigin }) {
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: secureCookies, path: '/' };

  // Short-lived cookies for the trip to Google and back.
  const stateCookie = `${cookieName}_oauth`;
  const linkCookie = `${cookieName}_link`;

  async function setSession(req, res, token) {
    // Drop any earlier session held by this browser.
    await auth.logout(req.cookies[cookieName]);
    res.cookie(cookieName, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
  }

  async function signIn(req, res, { token, user }, status = 200) {
    await setSession(req, res, token);
    res.status(status).json({ data: user });
  }

  return {
    async login(req, res) {
      const session = await auth.login(req.valid.body);
      if (req.cookies[linkCookie]) {
        await auth.connect(session.user, req.cookies[linkCookie]);
        res.clearCookie(linkCookie, cookieOptions);
      }
      await signIn(req, res, session);
    },
    async register(req, res) {
      await signIn(req, res, await auth.register(req.valid.body), 201);
    },
    async logout(req, res) {
      await auth.logout(req.cookies[cookieName]);
      res.clearCookie(cookieName, cookieOptions);
      res.status(204).end();
    },
    providers(req, res) {
      res.json({ data: { google: Boolean(google) } });
    },
    googleStart(req, res) {
      if (!google) throw new AppError(404, 'NOT_FOUND', 'Resource not found');
      const { url, state, verifier } = google.start();
      res.cookie(stateCookie, `${state}.${verifier}`, { ...cookieOptions, maxAge: LINK_TTL_MS });
      res.redirect(url);
    },
    // A browser lands here, so every outcome is a redirect to a page, not JSON.
    async googleCallback(req, res) {
      if (!google) throw new AppError(404, 'NOT_FOUND', 'Resource not found');
      const [state, verifier] = String(req.cookies[stateCookie] ?? '').split('.');
      res.clearCookie(stateCookie, cookieOptions);
      const back = (path) => res.redirect(new URL(path, clientOrigin).toString());
      const fail = (code) => back(`/login?error=${code}`);
      const { code } = req.query;
      // The state must match the one this browser started with.
      if (!state || req.query.state !== state || typeof code !== 'string') return fail('google_failed');

      let result;
      try {
        result = await auth.google(await google.profile(code, verifier));
      } catch (error) {
        req.log.warn({ err: error }, 'Google sign-in failed');
        return fail('google_failed');
      }
      if (result.link) {
        res.cookie(linkCookie, result.link, { ...cookieOptions, maxAge: LINK_TTL_MS });
      }
      if (result.error) return fail(result.error);
      await setSession(req, res, result.session.token);
      back('/');
    },
    me(req, res) {
      res.json({ data: req.user });
    },
  };
}
