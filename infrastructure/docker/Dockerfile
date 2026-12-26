# One file, one target per service: web, api, worker, migrate.
FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS manifests
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
COPY worker/package.json worker/
COPY shared/package.json shared/

# Everything, including build tools.
FROM manifests AS deps
# Installed first so that Prisma picks the migration engine matching this system.
# The migration container has no internet access to fetch another one.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN npm ci --no-fund --no-audit

FROM deps AS build
COPY . .
RUN npx prisma generate && NEXT_OUTPUT=standalone npm run build

# What the API and worker need to run.
FROM manifests AS prod-deps
RUN npm ci --omit=dev --no-fund --no-audit --include-workspace-root \
  -w @archive/server -w @archive/worker -w @archive/shared

# Applies database migrations, then exits.
FROM deps AS migrate
COPY prisma.config.mjs ./
COPY prisma prisma
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=prod-deps /app ./
COPY --from=build /app/node_modules/.prisma node_modules/.prisma
COPY shared/src shared/src
COPY infrastructure/scripts infrastructure/scripts
# A new volume takes this folder's owner, so the app can write without root.
RUN mkdir -p /data/storage && chown node:node /data/storage
ENV STORAGE_DIR=/data/storage

FROM runtime AS api
COPY server/src server/src
USER node
EXPOSE 4000
CMD ["node", "server/src/index.js"]

FROM runtime AS worker
COPY worker/src worker/src
USER node
CMD ["node", "worker/src/index.js"]

FROM base AS web
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build /app/client/.next/standalone ./
COPY --from=build /app/client/.next/static client/.next/static
USER node
EXPOSE 3000
CMD ["node", "client/server.js"]
