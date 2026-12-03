import fs from 'node:fs';

// Settings come from the environment (on the prod box: /etc/dodla/api.env,
// loaded by the dodla-api systemd service). Nothing secret has a default.
const env = process.env;

export const config = {
  port: Number(env.PORT ?? 4000),
  // Production sits behind nginx, so it listens on loopback only. In
  // development it listens on the LAN so Expo Go on a phone can reach it.
  host: env.HOST ?? (env.NODE_ENV === 'production' ? '127.0.0.1' : '0.0.0.0'),
  databaseUrl: env.DATABASE_URL ?? 'postgres://localhost:5432/dodla_dev',
  // Origins allowed to call the API from a browser (the web app). Native apps
  // do not send an Origin header and are unaffected.
  corsOrigins: (env.CORS_ORIGINS ?? 'https://dodla.artham.app,http://localhost:8081,http://localhost:5178')
    .split(',').map(s => s.trim()).filter(Boolean),
  commit: env.GIT_COMMIT ?? releaseCommit() ?? 'dev',
};

// The deploy writes the commit it shipped into <release>/api/COMMIT, so
// /health can say which build is running (checked by the deploy's smoke test).
function releaseCommit(): string | null {
  try {
    return fs.readFileSync(new URL('../COMMIT', import.meta.url), 'utf8').trim() || null;
  } catch {
    return null;
  }
}
