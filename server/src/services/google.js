import { decodeIdToken, generateCodeVerifier, generateState, Google } from 'arctic';

// Google sign-in: authorization code with PKCE.
export function createGoogle({ clientId, clientSecret, redirectUri }) {
  const client = new Google(clientId, clientSecret, redirectUri);
  return {
    start() {
      const state = generateState();
      const verifier = generateCodeVerifier();
      const url = client.createAuthorizationURL(state, verifier, ['openid', 'email']);
      // Lets someone with several Google accounts choose one.
      url.searchParams.set('prompt', 'select_account');
      return { url: url.toString(), state, verifier };
    },

    // The token comes straight from Google over TLS, in exchange for our secret,
    // so its claims can be read without checking the signature again.
    async profile(code, verifier) {
      const tokens = await client.validateAuthorizationCode(code, verifier);
      const claims = decodeIdToken(tokens.idToken());
      return {
        id: String(claims.sub),
        email: String(claims.email ?? '').trim().toLowerCase(),
        emailVerified: claims.email_verified === true,
      };
    },
  };
}
