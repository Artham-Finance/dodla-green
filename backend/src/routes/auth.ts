import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db.js';
import { bearer, checkPassword, createSession, deleteSession, requireAuth } from '../auth.js';

const Login = z.object({
  kind: z.enum(['staff', 'supplier']),
  login: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
  device: z.enum(['phone', 'computer']).default('phone'),
});

const WRONG = 'Wrong user ID or password.';

// loginLimit: sign-in attempts per IP per minute, against password guessing.
export function authRoutes(app: FastifyInstance, db: Db, loginLimit: number) {
  app.post('/auth/login', {
    config: { rateLimit: { max: loginLimit, timeWindow: '1 minute' } },
  }, async (req, reply) => {
    const parsed = Login.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Enter your user ID and password.' });
    const { kind, login, password, device } = parsed.data;

    if (kind === 'staff') {
      const u = (await db.query('select id, password_hash, active from staff_users where lower(login) = lower($1)', [login])).rows[0];
      if (!u || !(await checkPassword(password, u.password_hash))) return reply.code(401).send({ error: WRONG });
      if (!u.active) return reply.code(403).send({ error: 'This account is deactivated. Contact your Admin.' });
      return createSession(db, 'staff', Number(u.id), device);
    }

    // Suppliers sign in with their user ID or their 10-digit mobile number.
    const digits = login.replace(/\D/g, '').slice(-10);
    const byMobile = digits.length === 10 && /^[\d\s+]+$/.test(login);
    const s = (await db.query(
      `select id, password_hash from suppliers
        where lower(login) = lower($1) or ($2 and mobile = $3) limit 1`, [login, byMobile, digits])).rows[0];
    if (!s) {
      // a sub-user of a master supplier
      const u = (await db.query(
        `select id, password_hash, active from supplier_users
          where lower(login) = lower($1) or ($2 and mobile = $3) limit 1`, [login, byMobile, digits])).rows[0];
      if (!u || !(await checkPassword(password, u.password_hash))) return reply.code(401).send({ error: WRONG });
      if (!u.active) return reply.code(403).send({ error: 'This login is switched off. Ask your master supplier to switch it on.' });
      return createSession(db, 'supplier_user', Number(u.id), device);
    }
    if (!(await checkPassword(password, s.password_hash))) return reply.code(401).send({ error: WRONG });
    // Pending and Suspended suppliers may sign in (waiting / view-only screens);
    // the app reads the status from /me.
    return createSession(db, 'supplier', Number(s.id), device);
  });

  app.post('/auth/logout', async (req, reply) => {
    const t = bearer(req);
    if (t) await deleteSession(db, t);
    return reply.code(204).send();
  });

  app.get('/me', { preHandler: requireAuth(db) }, async req => req.principal);
}
