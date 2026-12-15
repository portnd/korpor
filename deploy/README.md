# Running Korpor in production

https://korpor.how.co.th: one Docker Compose project (web and PostgreSQL) behind the server's Caddy.

## Release
```sh
git push origin main:production
```
1. `deploy.yml` runs every check again on that commit, builds the image, scans it and publishes `ghcr.io/portnd/korpor:<commit>`.
2. The server looks at the `production` branch every minute. When the image for its commit exists, it backs up the database, starts the new version and waits for `/api/health`. An unhealthy version is replaced by the previous one.
3. The workflow passes only when the public site reports the new commit.

The server pulls, so GitHub holds no key to it. To go back, push an older commit to `production`. Migrations are forward-only: each one must also work with the previous version of the code.

## On the server (`~/korpor`)
| File | |
|---|---|
| `compose.yaml`, `release.sh` | Copies of the files here, installed by hand. A change here does not reach the server by itself |
| `.env` (mode 600) | `POSTGRES_PASSWORD`, `KORPOR_VERSION`, `EDGE_NETWORK` (the network Caddy is on) |
| `release.log` | What was released, and why a release failed |
| `backups/` | A dump before each release and every night, newest 30 kept |

Cron: `release.sh` every minute and `release.sh backup` at night. `Caddyfile.snippet` is the site block in Caddy's file.

Restore into a scratch database first:
```sh
docker compose exec -T korpor-postgres createdb -U korpor restore_check
docker compose exec -T korpor-postgres pg_restore -U korpor -d restore_check < backups/<file>
```

Not in place yet: a copy of the backups off this server, and alerts when the site is down.
