import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { config } from './config.js';
import type { Db } from './db.js';
import { authRoutes } from './routes/auth.js';

export async function buildApp(db: Db, opts: { logger?: boolean; loginLimitPerMinute?: number } = {}) {
  const app = Fastify({ logger: opts.logger ?? false, trustProxy: true, bodyLimit: 1_000_000 });
  await app.register(cors, { origin: config.corsOrigins });
  // Global limit is generous; /auth/login sets its own, tighter one.
  await app.register(rateLimit, { max: 300, timeWindow: '1 minute' });

  app.get('/health', async () => {
    await db.query('select 1');
    return { ok: true, commit: config.commit };
  });

  authRoutes(app, db, opts.loginLimitPerMinute ?? 10);
  return app;
}
