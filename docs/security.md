# Security review (Phase 8)

A review of this project's own code and configuration, done by its author. It is not an independent audit or a penetration test.

## In place

| Area | Measure | How it was checked |
|---|---|---|
| Passwords | argon2id, 7 characters minimum with an uppercase letter, a lowercase letter and a number, open sign-up, limited to 10 attempts per hour per address; changing a password ends all sessions | tests |
| Sessions | Random token, only its hash stored; `__Host-` cookie, HttpOnly, Secure, SameSite=Lax | tests, production stack |
| CSRF | SameSite plus a required `Origin` on changes | tests, production stack |
| Access control | Every query is limited to the signed-in user | tests with a second user |
| Injection | Prisma and parameterised SQL; `zod` on input; links limited to `http(s)` | tests, code reading |
| Uploads | Type read from the bytes, re-encoded without metadata, size and pixel limits, random names | tests |
| Abuse | 10 failed sign-ins per 15 minutes; 600 requests per minute per address; 11 MB body limit at Caddy | tests, production stack |
| Transport and headers | HTTPS, HSTS, CSP, no framing, no sniffing | production stack |
| Exposure | Only Caddy publishes ports; database and Redis on a network without internet; Redis password | production stack |
| Containers | Non-root; app containers read-only with no capabilities | production stack |
| Secrets | Read from the environment; not in images or logs | production stack |

## Accepted limits

- The page content policy allows inline scripts and styles, which Next.js needs without per-request nonces. React escapes output, and no code inserts raw HTML.
- No second factor, and no password reset by email.
- Request and sign-in limits are kept in memory: they reset on restart and assume one API process.
- Backups and the data on disk are not encrypted.
- Connections between containers are not encrypted; they stay on one machine.
- `npm audit` reports 4 high findings in Prisma's command-line tooling (including `mysql2`, unused here). The API and worker images still contain these packages, though the app does not load them. Fixing them needs Prisma 8; review when upgrading.
- Base images are pinned to a major version, not a digest. Rebuild with `--pull` to take updates.
