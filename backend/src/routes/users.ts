import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db.js';
import { bearer, hashPassword } from '../auth.js';
import { staffOnly } from '../perm.js';
import { firstIssue, LOGIN_RE, MIN_PASSWORD, Password } from '../validate.js';
import crypto from 'node:crypto';

const bad = (reply: FastifyReply, code: number, error: string) => reply.code(code).send({ error });
const ROLE = z.enum(['admin', 'management', 'accounts']);
const view = (u: Record<string, any>) => ({ id: Number(u.id), name: u.name, login: u.login, role: u.role, active: u.active });

// Dodla staff accounts. Admin only (web app: "Only an Admin creates Dodla staff accounts").
export function userRoutes(app: FastifyInstance, db: Db) {
  const admin = staffOnly(db, 'master');

  app.get('/users', { preHandler: admin }, async () =>
    (await db.query('select id, name, login, role, active from staff_users order by active desc, name')).rows.map(view));

  const NewUser = z.object({
    name: z.string().trim().min(1, 'Enter a name.').max(200),
    login: z.string().trim().toLowerCase().refine(v => LOGIN_RE.test(v), 'Choose a user ID of at least 4 letters or numbers (a-z, 0-9, . _ -).'),
    role: ROLE,
    password: z.string().min(MIN_PASSWORD, `Set a temporary password of at least ${MIN_PASSWORD} characters.`).max(200),
  });
  app.post('/users', { preHandler: admin }, async (req, reply) => {
    const p = NewUser.safeParse(req.body);
    if (!p.success) return bad(reply, 400, firstIssue(p.error));
    const { name, login, role, password } = p.data;
    const taken = (await db.query(
      `select 1 from staff_users where lower(login) = $1 union all select 1 from suppliers where lower(login) = $1 union all select 1 from supplier_users where lower(login) = $1 limit 1`, [login])).rowCount;
    if (taken) return bad(reply, 409, 'That user ID is already taken.');
    const u = (await db.query(
      `insert into staff_users (name, login, role, password_hash) values ($1, $2, $3, $4) returning id, name, login, role, active`,
      [name, login, role, await hashPassword(password)])).rows[0];
    return reply.code(201).send(view(u));
  });

  const IdP = z.object({ id: z.coerce.number().int().positive() });
  const Patch = z.object({ name: z.string().trim().min(1).max(200).optional(), role: ROLE.optional(), active: z.boolean().optional() });
  app.patch('/users/:id', { preHandler: admin }, async (req, reply) => {
    const ip = IdP.safeParse(req.params), p = Patch.safeParse(req.body);
    if (!ip.success) return bad(reply, 404, 'User not found.');
    if (!p.success) return bad(reply, 400, 'Check the changes.');
    const id = ip.data.id, me = req.principal!;
    // An Admin cannot lock themselves out.
    if (id === me.id && (p.data.active === false || (p.data.role && p.data.role !== 'admin')))
      return bad(reply, 409, 'You cannot deactivate your own account or remove your own Admin role.');
    const client = await db.connect();
    try {
      await client.query('begin');
      // Lock every active Admin row first, so two Admins demoting each other at
      // the same moment run one after the other and the second sees the first.
      await client.query(`select id from staff_users where role = 'admin' and active order by id for update`);
      const cur = (await client.query('select * from staff_users where id = $1 for update', [id])).rows[0];
      if (!cur) { await client.query('rollback'); return bad(reply, 404, 'User not found.'); }
      const next = { name: p.data.name ?? cur.name, role: p.data.role ?? cur.role, active: p.data.active ?? cur.active };
      const u = (await client.query(
        `update staff_users set name = $2, role = $3, active = $4, updated_at = now() where id = $1 returning id, name, login, role, active`,
        [id, next.name, next.role, next.active])).rows[0];
      // there must always be at least one active Admin
      const admins = (await client.query(`select count(*)::int n from staff_users where role = 'admin' and active`)).rows[0].n;
      if (admins < 1) { await client.query('rollback'); return bad(reply, 409, 'There must be at least one active Admin.'); }
      if (!next.active) await client.query(`delete from sessions where kind = 'staff' and subject_id = $1`, [id]);
      await client.query('commit');
      return view(u);
    } catch (e) { await client.query('rollback'); throw e; } finally { client.release(); }
  });

  // Reset a password. The user's other sessions end; an Admin resetting their
  // own password keeps the session they are using.
  app.post('/users/:id/password', { preHandler: admin }, async (req, reply) => {
    const ip = IdP.safeParse(req.params), p = Password.safeParse(req.body);
    if (!ip.success) return bad(reply, 404, 'User not found.');
    if (!p.success) return bad(reply, 400, firstIssue(p.error));
    const r = await db.query('update staff_users set password_hash = $2, updated_at = now() where id = $1', [ip.data.id, await hashPassword(p.data.password)]);
    if (!r.rowCount) return bad(reply, 404, 'User not found.');
    const keep = crypto.createHash('sha256').update(bearer(req) ?? '').digest('hex');
    await db.query(`delete from sessions where kind = 'staff' and subject_id = $1 and token_hash <> $2`, [ip.data.id, keep]);
    return reply.code(204).send();
  });
}
