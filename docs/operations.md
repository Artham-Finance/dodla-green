# DNP RM (formerly Dodla Green): operations

## What runs where

| Piece | Where |
|---|---|
| Website (the Expo app, web build) | https://dodla.artham.app — nginx serves `/app/current/web` |
| API | `https://dodla.artham.app/api/…` — nginx → `127.0.0.1:4000`, systemd service `dodla-api` |
| Database | PostgreSQL 14 on the same box, database `dodla` |
| Uploaded documents and photos | `/var/lib/dodla/uploads` |
| API settings (database password etc.) | `/etc/dodla/api.env` (made on the box; never in git) |
| Server | Lightsail `ap-south-1`, CloudFormation stack `dodla-prod` (`infrastructure/prod.yml`), static IP `dodla-prod-ip` |
| Test server | https://dodla-test.artham.app — same setup on a nano box (512 MB), stack `dodla-test` (`infrastructure/test.yml`). **No static IP** (the account is at its Lightsail limit): the address survives a reboot but changes on stop/start, and then the GoDaddy record and `TEST_SERVER_HOST` must be updated. Its own database: nothing is shared with production. |
| Phone app | Expo project `@prakash-developer/dodla-green` |
| Test phone app | EAS profile `preview`: an APK named "DNP RM (Test)", id `app.artham.dodlagreen.test`, talking to the test server. Installs next to the Play Store app. Build: `npx eas-cli build -p android --profile preview` in `mobile/`. |

## Deploy

Every pull request runs CI (`.github/workflows/ci.yml`). Every merge to `main` deploys (`.github/workflows/deploy.yml`), **first to test, then to production after approval**:

1. CI: web build check, backend tests on PostgreSQL 14, app checks.
2. Build the API once (compiled, production dependencies only) and the website twice, once per server (`EXPO_PUBLIC_API_URL=https://<domain>/api` is baked in at build time).
3. **Test server** (`dodla-test.artham.app`), then **production** (`dodla.artham.app`), each with the same steps (`.github/workflows/deploy-server.yml`):
   1. Upload to `/app/releases/<sha>`; run migrations; create the first Admin if none exists (`TEST_ADMIN_PASSWORD` / `PROD_ADMIN_PASSWORD`; create-only, never changes an existing account).
   2. Switch `/app/current`, restart `dodla-api`, wait for `/health`. **If the API does not start, the previous release is put back.**
   3. Smoke test over HTTPS: website, a deep link, `/api/health`, `/api/me` refused, and that both the website and the API report the deployed commit.
4. Production waits for approval: open the run (Actions → Deploy) and choose **Review deployments → production → Approve**. Approvers are set in Settings → Environments → production. If the test deploy fails, production is not offered.

Approve the newest waiting run and reject older ones: approving an older run ships older code. (Re-running an older run is also how to roll production back on purpose.)

Re-run a deploy: Actions → Deploy → Run workflow. Secrets: `TEST_SERVER_HOST`, `TEST_SSH_KEY`, `TEST_ADMIN_PASSWORD` in the `test` environment, the matching `PROD_*` ones in `production` (Settings → Environments).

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

## Test server: set up or rebuild

1. `cp infrastructure/params/test.example.json infrastructure/params/test.json` and put the public half of the `TEST_SSH_KEY` deploy key in `SshPublicKey`.
2. `./infrastructure/deploy.sh test` (AWS CLI, ap-south-1). Takes a few minutes, plus 2–3 minutes of bootstrap on the box.
3. Set the `TEST_SERVER_HOST` secret (environment `test`) to the `InstanceIp` output; GoDaddy: A record `dodla-test` → that IP.
4. Actions → Deploy → Run workflow. The test deploy issues the HTTPS certificate once DNS resolves.

Clearing test data works as on production (`backend/scripts/clear-test-data.sql`). Rebuilding the test box starts it from an empty database.

## Change the server size

Lightsail cannot resize. Change `BundleId` **and** `InstanceName` in `infrastructure/params/prod.json` (or the template defaults) and run `./infrastructure/deploy.sh prod`. CloudFormation builds the new box, moves the static IP across (the address does not change), and removes the old one. Then re-run Deploy. Before doing this with live data, back up the database and uploads and restore them on the new box.
