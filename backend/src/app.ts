import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import { config } from './config.js';
import type { Db } from './db.js';
import { authRoutes } from './routes/auth.js';
import { masterRoutes } from './routes/masters.js';
import { supplierRoutes } from './routes/suppliers.js';
import { userRoutes } from './routes/users.js';
import { MAX_UPLOAD_BYTES } from './storage.js';

export async function buildApp(db: Db, opts: { logger?: boolean; loginLimitPerMinute?: number } = {}) {
  const app = Fastify({ logger: opts.logger ?? false, trustProxy: true, bodyLimit: 1_000_000 });
  await app.register(cors, { origin: config.corsOrigins, methods: ['GET', 'POST', 'PATCH', 'DELETE'] });
  await app.register(multipart, { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 5 } });
  // Global limit is generous; sign-in and registration set tighter ones.
  await app.register(rateLimit, { max: 300, timeWindow: '1 minute' });

  app.get('/health', async () => {
    await db.query('select 1');
    return { ok: true, commit: config.commit };
  });

  authRoutes(app, db, opts.loginLimitPerMinute ?? 10);
  supplierRoutes(app, db, opts.loginLimitPerMinute ?? 5);
  userRoutes(app, db);
  masterRoutes(app, db);
  return app;
}
