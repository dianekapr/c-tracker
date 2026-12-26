# Collection Archive

A personal archive for K-pop collectibles: what you own, what it cost and what it sells for.

## Run it locally

Needs Node 24 and Docker.

```sh
cp .env.example .env     # first time only
npm install
npm run services:up      # PostgreSQL on 5434, Redis on 6380
npm run db:generate
npm run db:deploy
npm run user:create      # your account
npm run db:seed          # optional: demo account with invented data
npm run dev              # web on 3000, API on 4000, worker
```

Open http://localhost:3000 and sign in to reach your collection. Anyone who can reach the app can also create their own account from the sign-in page; each account sees only its own collection.

| Command | Does |
|---|---|
| `npm test` | API tests (no database needed) |
| `npm run test:integration` | Database tests, in a separate `_test` database |
| `npm run lint` | ESLint |
| `npm run user:password` | Change a password and sign out everywhere |
| `npm run jobs -- status` | Background job schedules and recent failures |
| `npm run jobs -- run sweep-files --dry-run` | Show unused photo folders without moving them |
| `npm run build` | Production build of the web app |
| `npm run db:migrate` | Create a migration after a schema change |
| `npm run services:down` | Stop PostgreSQL and Redis (data is kept) |

Uploaded photos are kept in `storage/`. It is not in Git, so back it up along with the database.

## Layout

`client/` Next.js, `server/` Express, `worker/` background process, `shared/` code used by server and worker, `prisma/` schema and migrations, `infrastructure/` deployment files.

## Deployment

See [docs/deployment.md](docs/deployment.md).

Design and decisions, including the development log: [docs/architecture.md](docs/architecture.md).
