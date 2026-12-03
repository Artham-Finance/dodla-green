# Dodla Green: operations

## What runs where

| Piece | Where |
|---|---|
| Website (the Expo app, web build) | https://dodla.artham.app — nginx serves `/app/current/web` |
| API | `https://dodla.artham.app/api/…` — nginx → `127.0.0.1:4000`, systemd service `dodla-api` |
| Database | PostgreSQL 14 on the same box, database `dodla` |
| Uploaded documents and photos | `/var/lib/dodla/uploads` |
| API settings (database password etc.) | `/etc/dodla/api.env` (made on the box; never in git) |
| Server | Lightsail `ap-south-1`, CloudFormation stack `dodla-prod` (`infrastructure/prod.yml`), static IP `dodla-prod-ip` |
| Phone app | Expo project `@prakash-developer/dodla-green` |

## Deploy

Every merge to `main` deploys (`.github/workflows/deploy.yml`):

1. CI: web build check, backend tests on PostgreSQL 14, app checks.
2. Build the website (`EXPO_PUBLIC_API_URL=https://dodla.artham.app/api`) and the API (compiled, production dependencies only).
3. Upload to `/app/releases/<sha>`; run migrations; create the first Admin if none exists (`PROD_ADMIN_PASSWORD`; create-only, never changes an existing account).
4. Switch `/app/current`, restart `dodla-api`, wait for `/health`. **If the API does not start, the previous release is put back.**
5. Smoke test over HTTPS: website, a deep link, `/api/health`, `/api/me` refused, and that both the website and the API report the deployed commit.

Re-run a deploy: Actions → Deploy → Run workflow.

## Roll back

- Re-run an older Deploy run (Actions), or on the box: `/app/rollback.sh` (previous release) or `/app/rollback.sh <sha>`. The last five releases are kept.
- Migrations only move forward. A rollback runs older code against the newer schema, so write migrations that older code tolerates (add columns, do not drop or rename in the same release).

## Backups

- Nightly (`/etc/cron.daily/dodla-backup`): `pg_dump` and a tarball of the uploads into `/var/backups/dodla`, 14 days kept.
- These are on the same server. Copy them off the box (S3 or Lightsail snapshots) before real money flows through the app; that needs IAM permissions the deploy user does not have yet.
- Restore the database: `gunzip -c /var/backups/dodla/db-YYYY-MM-DD.sql.gz | sudo -u postgres psql dodla` (into an empty database).

## Access

- SSH: `ssh ubuntu@<static IP>` with the Lightsail default key (or the browser SSH in the Lightsail console).
- Logs: `sudo journalctl -u dodla-api -f`, `/var/log/nginx/`, first boot `/var/log/dodla-bootstrap.log`.
- Admin password: change it in the app (Account → Users → your row → Reset password). `PROD_ADMIN_PASSWORD` only matters the first time, when no Admin exists.

## Change the server size

Lightsail cannot resize. Change `BundleId` **and** `InstanceName` in `infrastructure/params/prod.json` (or the template defaults) and run `./infrastructure/deploy.sh prod`. CloudFormation builds the new box, moves the static IP across (the address does not change), and removes the old one. Then re-run Deploy. Before doing this with live data, back up the database and uploads and restore them on the new box.
