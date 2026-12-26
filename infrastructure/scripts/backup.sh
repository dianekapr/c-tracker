#!/usr/bin/env bash
# Writes backups/<time>/ with the database, the photos and their checksums.
# Run from cron. Copy the folder off the server: a backup on the same disk does
# not survive losing the disk.
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077
prod=infrastructure/scripts/prod.sh
env_file="${ENV_FILE:-.env.production}"
setting() { sed -n "s/^$1=//p" "$env_file" | tail -1; }
keep="${BACKUP_KEEP:-$(setting BACKUP_KEEP)}"
keep="${keep:-14}"

target="backups/$(date -u +%Y%m%dT%H%M%SZ)"
work="$target.partial"
mkdir -p "$work"
trap 'rm -rf "$work"' EXIT

$prod exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' >"$work/database.dump"
files=(database.dump)
if [ "$(setting STORAGE_DRIVER)" = "s3" ]; then
  echo "Photos are in S3 and are NOT in this backup; use your provider's versioning."
else
  # Database first: a photo added in between is an extra file, never a missing one.
  $prod run --rm --no-deps -T api tar -czf - -C /data/storage . >"$work/storage.tar.gz"
  files+=(storage.tar.gz)
fi

if command -v sha256sum >/dev/null; then sum=(sha256sum); else sum=(shasum -a 256); fi
(cd "$work" && "${sum[@]}" "${files[@]}" >SHA256SUMS)
mv "$work" "$target"
echo "Backup written to $target"

# Folder names sort by time; drop all but the newest $keep.
if [ "$keep" -gt 0 ]; then
  find backups -mindepth 1 -maxdepth 1 -type d -name '2*Z' | sort -r | tail -n +$((keep + 1)) |
    while read -r old; do rm -rf "$old"; done
fi
