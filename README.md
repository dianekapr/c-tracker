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
npm run dev              # web on 3000, API on 4000, worker
```

Open http://localhost:3000. The page shows whether the API, database and cache respond.

| Command | Does |
|---|---|
| `npm test` | API tests (no database needed) |
| `npm run lint` | ESLint |
| `npm run build` | Production build of the web app |
| `npm run db:migrate` | Create a migration after a schema change |
| `npm run services:down` | Stop PostgreSQL and Redis (data is kept) |

## Layout

`client/` Next.js, `server/` Express, `worker/` background process, `shared/` code used by server and worker, `prisma/` schema and migrations, `infrastructure/` deployment files (Phase 8).

Design and decisions, including the development log: [docs/architecture.md](docs/architecture.md).
