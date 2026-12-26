#!/usr/bin/env bash
# Replaces the database and photos with a backup. Database changes made since are
# lost; photos in use are moved to the storage trash for 30 days.
#   infrastructure/scripts/restore.sh backups/20260101T000000Z
# Set NO_SAFETY_BACKUP=1 only if the current data cannot be backed up.
set -euo pipefail
cd "$(dirname "$0")/../.."
prod=infrastructure/scripts/prod.sh
source="${1:?Usage: restore.sh backups/<folder>}"
source="${source%/}"
[ -f "$source/database.dump" ] || { echo "No database.dump in $source" >&2; exit 1; }

if command -v sha256sum >/dev/null; then sum=(sha256sum); else sum=(shasum -a 256); fi
(cd "$source" && "${sum[@]}" -c SHA256SUMS)

printf 'This replaces all current data with %s. Type "restore" to continue: ' "$source"
read -r answer
[ "$answer" = "restore" ] || { echo "Nothing changed."; exit 1; }

$prod up -d --wait postgres redis
if [ "${NO_SAFETY_BACKUP:-}" != "1" ]; then
  echo "Backing up the current data first..."
  BACKUP_KEEP=0 infrastructure/scripts/backup.sh
fi

$prod stop caddy web api worker
$prod exec -T postgres sh -c 'dropdb -U "$POSTGRES_USER" --force "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
$prod exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --exit-on-error' <"$source/database.dump"
# Sessions from the backup's time would come back to life; everyone signs in again.
$prod exec -T postgres sh -c 'psql -q -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "DELETE FROM \"Session\""'

if [ -f "$source/storage.tar.gz" ]; then
  # Current photos are moved into trash/ (emptied after 30 days), not deleted.
  $prod run --rm --no-deps -T api sh -c '
    set -e
    aside="/data/storage/trash/$(date -u +%F)/before-restore-$(date -u +%H%M%S)"
    mkdir -p "$aside"
    for folder in items wishlist; do
      if [ -d "/data/storage/$folder" ]; then mv "/data/storage/$folder" "$aside/"; fi
    done
    tar -xzf - -C /data/storage --exclude=./trash
  ' <"$source/storage.tar.gz"
fi
# Cached figures describe the old data. The worker re-creates its schedules.
$prod exec -T redis sh -c 'REDISCLI_AUTH="$REDIS_PASSWORD" redis-cli flushdb'

$prod up -d --wait
echo "Restored from $source"
