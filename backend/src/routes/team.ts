// A master supplier's team (client request, 15 Dec 2026): the main login plus
// up to three sub-users. Sub-users record transactions exactly as the main
// login does; everything lands in the master supplier's books, marked with
// who entered it. The main login manages the team; since 16 Dec 2026 Dodla
// Admin and Management can too, from the supplier's page (the audit trail
// shows who added or changed whom).
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db.js';
import { hashPassword, requireAuth } from '../auth.js';
import { fail } from '../http.js';
import { staffOnly } from '../perm.js';
import { firstIssue, LOGIN_RE, MIN_PASSWORD, mobile10 } from '../validate.js';
import { loginTaken } from './suppliers.js';

export const MAX_SUB_USERS = 3;

const Name = z.string().trim().min(2, 'Enter the name.').max(60);
const Job = z.string().trim().max(40).optional().transform(v => v || null);
const Mobile = z.string().trim().max(20).optional().transform((v, ctx) => {
  if (!v) return null;
  const m = mobile10(v);
  if (!m) { ctx.addIssue({ code: 'custom', message: 'Enter a 10-digit mobile number.' }); return z.NEVER; }
  return m;
});
const Login = z.string().trim().toLowerCase().refine(v => LOGIN_RE.test(v), 'Choose a user ID of at least 4 letters or numbers (a-z, 0-9, . _ -).');
const Pw = z.string().min(MIN_PASSWORD, `At least ${MIN_PASSWORD} characters.`).max(200);

const Add = z.object({ name: Name, job: Job, login: Login, mobile: Mobile, password: Pw });
const Change = z.object({ name: Name.optional(), job: Job, mobile: Mobile, active: z.boolean().optional() });
const IdP = z.object({ id: z.coerce.number().int().positive() });

const view = (u: Record<string, any>) => ({
  id: Number(u.id), name: u.name, job: u.job, login: u.login, mobile: u.mobile, active: u.active,
  createdAt: u.created_at, lastSeenAt: u.last_seen_at ?? null,
});
const LIST = `select u.*, (select max(last_seen_at) from sessions where kind = 'supplier_user' and subject_id = u.id) as last_seen_at
                from supplier_users u where u.supplier_id = $1 order by u.active desc, u.created_at`;

// The main login of an approved (or pending) master supplier.
function ownerOf(req: FastifyRequest): number {
  const p = req.principal!;
  if (p.kind !== 'supplier') fail(403, 'Only master suppliers can do this.');
  if (p.owner === false) fail(403, 'Only the main login can manage the team.');
  if (p.status === 'Rejected') fail(403, 'This master supplier was not approved.');
  return p.id;
}

// Turns database refusals into messages the person can act on.
function explain(staff: boolean) {
  return (e: unknown): never => {
    const { code, constraint } = e as { code?: string; constraint?: string };
    if (code === 'P0001') fail(409, staff ? `This master supplier already has ${MAX_SUB_USERS} sub-users. Switch one off first.` : `You already have ${MAX_SUB_USERS} sub-users. Switch one off first.`);
    if (code === '23505' && constraint === 'supplier_users_name_uq') fail(409, staff ? 'Someone in this team already has this name.' : 'Someone in your team already has this name.');
    if (code === '23505' && constraint === 'supplier_users_mobile_uq') fail(409, 'This mobile number is already in use.');
    if (code === '23505' && constraint === 'supplier_users_login_uq') fail(409, 'This user ID is already taken.');
    throw e;
  };
}

async function mobileFree(db: Db, mobile: string, exceptUser = 0) {
  return !(await db.query('select 1 from suppliers where mobile = $1 union all select 1 from supplier_users where mobile = $1 and id <> $2', [mobile, exceptUser])).rowCount;
}

// The same three changes, by the main login (/me/team) or by Dodla staff
// (/suppliers/:id/team). `sid` is the master supplier whose team it is.
async function addUser(db: Db, sid: number, body: unknown, staff: boolean) {
  const b = Add.safeParse(body);
  if (!b.success) fail(400, firstIssue(b.error));
  const v = b.data;
  const s = (await db.query('select name, contact from suppliers where id = $1', [sid])).rows[0];
  if (v.name.toLowerCase() === String(s.contact || s.name).toLowerCase()) fail(409, staff ? 'Someone in this team already has this name.' : 'Someone in your team already has this name.');
  if (await loginTaken(db, v.login)) fail(409, 'This user ID is already taken.');
  if (v.mobile && !(await mobileFree(db, v.mobile))) fail(409, 'This mobile number is already in use.');
  const u = await db.query(
    `insert into supplier_users (supplier_id, name, job, login, mobile, password_hash) values ($1,$2,$3,$4,$5,$6) returning *`,
    [sid, v.name, v.job, v.login, v.mobile, await hashPassword(v.password)]).catch(explain(staff));
  return view(u.rows[0]);
}

// Rename, change job or mobile, or switch a sub-user off / on. Switching
// off signs them out on every phone at once; their past entries stay.
async function changeUser(db: Db, sid: number, params: unknown, body: unknown, staff: boolean) {
  const ip = IdP.safeParse(params), b = Change.safeParse(body);
  if (!ip.success) fail(404, 'User not found.');
  if (!b.success) fail(400, firstIssue(b.error));
  const cur = (await db.query('select * from supplier_users where id = $1 and supplier_id = $2', [ip.data.id, sid])).rows[0];
  if (!cur) fail(404, 'User not found.');
  const v = b.data, raw = (body ?? {}) as Record<string, unknown>;
  const next = {
    name: v.name ?? cur.name,
    job: 'job' in raw ? v.job : cur.job,
    mobile: 'mobile' in raw ? v.mobile : cur.mobile,
    active: v.active ?? cur.active,
  };
  if (next.mobile && next.mobile !== cur.mobile && !(await mobileFree(db, next.mobile, cur.id))) fail(409, 'This mobile number is already in use.');
  const u = (await db.query(
    `update supplier_users set name = $2, job = $3, mobile = $4, active = $5, updated_at = now() where id = $1 returning *`,
    [cur.id, next.name, next.job, next.mobile, next.active]).catch(explain(staff))).rows[0];
  if (!u.active) await db.query(`delete from sessions where kind = 'supplier_user' and subject_id = $1`, [cur.id]);
  return view(u);
}

// A new password for a sub-user; they are signed out everywhere.
async function setPassword(db: Db, sid: number, params: unknown, body: unknown) {
  const ip = IdP.safeParse(params), b = z.object({ password: Pw }).safeParse(body);
  if (!ip.success) fail(404, 'User not found.');
  if (!b.success) fail(400, firstIssue(b.error));
  const r = await db.query('update supplier_users set password_hash = $3, updated_at = now() where id = $1 and supplier_id = $2',
    [ip.data.id, sid, await hashPassword(b.data.password)]);
  if (!r.rowCount) fail(404, 'User not found.');
  await db.query(`delete from sessions where kind = 'supplier_user' and subject_id = $1`, [ip.data.id]);
}

const SupP = z.object({ id: z.coerce.number().int().positive() });
const UserP = z.object({ id: z.coerce.number().int().positive(), userId: z.coerce.number().int().positive() });

export function teamRoutes(app: FastifyInstance, db: Db) {
  const signedIn = requireAuth(db);

  app.get('/me/team', { preHandler: signedIn }, async req => {
    const sid = ownerOf(req);
    const s = (await db.query('select name, contact, login, mobile from suppliers where id = $1', [sid])).rows[0];
    return {
      max: MAX_SUB_USERS,
      owner: { name: s.contact || s.name, login: s.login, mobile: s.mobile },
      users: (await db.query(LIST, [sid])).rows.map(view),
    };
  });
  app.post('/me/team', { preHandler: signedIn }, async (req, reply) => reply.code(201).send(await addUser(db, ownerOf(req), req.body, false)));
  app.patch('/me/team/:id', { preHandler: signedIn }, async req => changeUser(db, ownerOf(req), req.params, req.body, false));
  app.post('/me/team/:id/password', { preHandler: signedIn }, async (req, reply) => {
    await setPassword(db, ownerOf(req), req.params, req.body);
    return reply.code(204).send();
  });

  // Dodla staff: who can sign in for a master supplier. Every staff member
  // can see the team; Admin and Management can add and manage it.
  app.get('/suppliers/:id/team', { preHandler: staffOnly(db) }, async req => {
    const ip = IdP.safeParse(req.params);
    if (!ip.success) fail(404, 'Supplier not found.');
    return { max: MAX_SUB_USERS, users: (await db.query(LIST, [ip.data.id])).rows.map(view) };
  });

  // The master supplier a staff change is for: it must exist and not be rejected.
  async function supplierFor(params: unknown) {
    const ip = SupP.safeParse(params);
    const s = ip.success ? (await db.query('select id, status from suppliers where id = $1', [ip.data.id])).rows[0] : null;
    if (!s) fail(404, 'Supplier not found.');
    if (s.status === 'Rejected') fail(409, 'This master supplier was not approved.');
    return Number(s.id);
  }
  const decide = staffOnly(db, 'decide');
  const userParams = (params: unknown) => { const u = UserP.safeParse(params); return { id: u.success ? u.data.userId : 0 }; };

  app.post('/suppliers/:id/team', { preHandler: decide }, async (req, reply) =>
    reply.code(201).send(await addUser(db, await supplierFor(req.params), req.body, true)));
  app.patch('/suppliers/:id/team/:userId', { preHandler: decide }, async req =>
    changeUser(db, await supplierFor(req.params), userParams(req.params), req.body, true));
  app.post('/suppliers/:id/team/:userId/password', { preHandler: decide }, async (req, reply) => {
    await setPassword(db, await supplierFor(req.params), userParams(req.params), req.body);
    return reply.code(204).send();
  });
}
