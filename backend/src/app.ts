import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import { config } from './config.js';
import { actorStore, type Db } from './db.js';
import { HttpError } from './http.js';
import { activityRoutes } from './routes/activity.js';
import { teamRoutes } from './routes/team.js';
import { auditRoutes } from './routes/audit.js';
import { attachmentRoutes } from './routes/attachments.js';
import { authRoutes } from './routes/auth.js';
import { booksRoutes } from './routes/books.js';
import { farmerRoutes } from './routes/farmers.js';
import { masterRoutes } from './routes/masters.js';
import { supplierRoutes } from './routes/suppliers.js';
import { userRoutes } from './routes/users.js';
import { MAX_UPLOAD_BYTES } from './storage.js';

export async function buildApp(db: Db, opts: { logger?: boolean; loginLimitPerMinute?: number } = {}) {
  const app = Fastify({ logger: opts.logger ?? false, trustProxy: true, bodyLimit: 1_000_000 });
  // every request gets its own audit context (db.ts actorStore)
  app.addHook('onRequest', (_req, _reply, done) => actorStore.run({}, done));
  await app.register(cors, { origin: config.corsOrigins, methods: ['GET', 'POST', 'PATCH', 'DELETE'] });
  await app.register(multipart, { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 5 } });
  // Global limit is generous; sign-in and registration set tighter ones.
  await app.register(rateLimit, { max: 300, timeWindow: '1 minute' });

  // HttpError (thrown with fail()) becomes { error, code, params }; anything
  // else unexpected is logged and answered with a plain 500.
  app.setErrorHandler((err: Error & { statusCode?: number }, req, reply) => {
    if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message, code: err.code, params: err.params });
    if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ error: err.message });
    if (err.name === 'ZodError') return reply.code(400).send({ error: 'Please check the form.' });
    req.log.error(err);
    return reply.code(500).send({ error: 'Something went wrong. Please try again.' });
  });

  app.get('/health', async () => {
    await db.query('select 1');
    return { ok: true, commit: config.commit };
  });

  authRoutes(app, db, opts.loginLimitPerMinute ?? 10);
  supplierRoutes(app, db);
  userRoutes(app, db);
  masterRoutes(app, db);
  farmerRoutes(app, db);
  booksRoutes(app, db);
  attachmentRoutes(app, db);
  activityRoutes(app, db);
  teamRoutes(app, db);
  auditRoutes(app, db);
  return app;
}
