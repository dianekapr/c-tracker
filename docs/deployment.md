# Deploying to a Linux VPS

The stack is Caddy (HTTPS), the web app, the API, a worker, PostgreSQL and Redis. Only Caddy is reachable from the internet.

## 1. What you need

- A Linux VPS with 2 GB of RAM or more and 20 GB of disk. With 2 GB, add swap before the first build.
- [Docker Engine with the Compose plugin](https://docs.docker.com/engine/install/).
- A domain whose A record (and AAAA, if you use IPv6) points at the server.
- Ports 80 and 443 open. Port 80 is needed to get the certificate.

```sh
sudo ufw allow OpenSSH
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
```

Docker publishes ports past `ufw`, so never add a `ports:` entry for PostgreSQL or Redis.

## 2. First deployment

On the server:

```sh
git clone <your repository URL> collection-archive
cd collection-archive
cp .env.production.example .env.production
chmod 600 .env.production
```

Edit `.env.production`: set `DOMAIN`, and give `POSTGRES_PASSWORD` and `REDIS_PASSWORD` each their own `openssl rand -hex 24`. Then:

```sh
infrastructure/scripts/prod.sh up -d --build --wait
infrastructure/scripts/prod.sh run --rm --no-deps api node infrastructure/scripts/create-user.js
```

Open `https://your-domain` and sign in. Sign-up is open: anyone who knows the address can create an account and use your storage. Do not run the demo seed on a server; it refuses anyway.

The database password is set when the database volume is first created. Changing it later in `.env.production` alone will not work.

## 3. Updating

Take a backup first, because migrations are not reversed automatically.

```sh
infrastructure/scripts/backup.sh
git pull
infrastructure/scripts/prod.sh up -d --build --wait
```

The `migrate` service applies new migrations before the API starts. To go back after a failed update, check out the previous commit, run `up -d --build --wait`, and if the database had been migrated, restore the backup.

Every so often, refresh the base images too:

```sh
infrastructure/scripts/prod.sh build --pull
infrastructure/scripts/prod.sh pull caddy postgres redis
infrastructure/scripts/prod.sh up -d --wait
```

A new PostgreSQL major version (17 to 18) needs a dump and restore, not just a new image tag.

## 4. Backups

`infrastructure/scripts/backup.sh` writes `backups/<time>/` with the database, the photos and checksums, and keeps the newest `BACKUP_KEEP` folders. Schedule it with `crontab -e`:

```
15 2 * * * cd /home/you/collection-archive && infrastructure/scripts/backup.sh >> backups.log 2>&1
```

**Copy backups off the server.** For example, from your own computer:

```sh
rsync -a you@your-domain:collection-archive/backups/ ~/archive-backups/
```

Backups are not encrypted and contain your whole collection. Keep a copy of `.env.production` somewhere safe, such as a password manager.

To restore (the current database is replaced; a safety backup is taken first, and you are asked to type `restore`):

```sh
infrastructure/scripts/restore.sh backups/20260101T020000Z
```

Everyone is signed out afterwards. Photos that were in use are moved to the storage trash for 30 days. Try a restore once before you depend on it.

## 5. Running it

| Task | Command (after `infrastructure/scripts/prod.sh`) |
|---|---|
| Status and health | `ps` |
| Follow logs | `logs -f api worker` |
| Change a password | `run --rm --no-deps api node infrastructure/scripts/set-password.js` |
| Job schedules and failures | `exec worker node worker/src/cli.js status` |
| Unused photo folders | `exec worker node worker/src/cli.js run sweep-files --dry-run` |
| Stop (data is kept) | `down` |

Never use `down -v` on the server: it deletes the database and the photos.

`GET https://your-domain/api/v1/health/ready` returns 200 when the database is up (`degraded` if only Redis is down) and 503 otherwise. Point an uptime monitor at it. Nothing alerts you about failed jobs or an unhealthy container, and Docker restarts a container that exits, not one that is only unhealthy.

## 6. Photos in S3 (optional)

Set `STORAGE_DRIVER=s3` and the `S3_*` values in `.env.production`. Use a private bucket; the API reads it and serves photos to their owner. The key needs to list, read, write, copy and delete objects.

- Choose this before you add photos. There is no tool to move existing files.
- `backup.sh` does not include S3 photos. Turn on versioning at your provider.

## 7. If something is wrong

| Symptom | Check |
|---|---|
| No certificate | DNS points here and port 80 is open; `logs caddy` |
| `up` fails at `migrate` | `logs migrate`; the database password must match the one used at creation |
| Sign-in answers "origin not allowed" | `DOMAIN` must be exactly the host in the address bar |
| Build is killed | Not enough memory; add swap |
| "Too many attempts" | Sign-in locks for 15 minutes after 10 failures; `restart api` clears it |
