#!/usr/bin/env bash
# docker compose for the production stack, e.g.:
#   infrastructure/scripts/prod.sh up -d --build --wait
#   infrastructure/scripts/prod.sh logs -f api
set -euo pipefail
cd "$(dirname "$0")/../.."
env_file="${ENV_FILE:-.env.production}"
if [ ! -f "$env_file" ]; then
  echo "Missing $env_file. Copy .env.production.example and fill it in." >&2
  exit 1
fi
exec docker compose -f docker-compose.prod.yml --env-file "$env_file" "$@"
