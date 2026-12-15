import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { actorStore, type Actor, type Db } from './db.js';

export type Kind = 'staff' | 'supplier';
// a session's subject: a staff member, a supplier's main login, or a sub-user
export type SessionKind = Kind | 'supplier_user';
export type Device = 'phone' | 'computer';
export type Role = 'admin' | 'management' | 'accounts';

export interface Principal {
  kind: Kind;
  id: number;
  name: string;
  login: string;
  role?: Role;            // staff only
  status?: string;        // supplier only
  // suppliers only: who of the master supplier's people is signed in. `id`
  // stays the master supplier's, so every record lands in its books.
  owner?: boolean;        // the main login
  userId?: number;        // a sub-user's own id (main login: none)
  userName?: string;      // the person, for "Entered by"
  job?: string | null;    // a sub-user's job, e.g. Accountant
}

const BCRYPT_ROUNDS = 12;
export const hashPassword = (pw: string) => bcrypt.hash(pw, BCRYPT_ROUNDS);
export const checkPassword = (pw: string, hash: string | null) => (hash ? bcrypt.compare(pw, hash) : Promise.resolve(false));

const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

// Computer sessions end at the next midnight in India (UTC+5:30).
export function nextMidnightIST(now = new Date()): Date {
  const IST = 330 * 60_000;
  const local = new Date(now.getTime() + IST);
  local.setUTCHours(24, 0, 0, 0);
  return new Date(local.getTime() - IST);
}

export async function createSession(db: Db, kind: SessionKind, subjectId: number, device: Device) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = device === 'computer' ? nextMidnightIST() : null;
  await db.query(
    'insert into sessions (token_hash, kind, subject_id, device, expires_at) values ($1, $2, $3, $4, $5)',
    [sha256(token), kind, subjectId, device, expiresAt],
  );
  // the audit trail notes every sign-in, by the person
  const p = await principalFor(db, token);
  if (p) {
    const a = actorOf(p);
    await db.query(
      `insert into audit_log (actor_kind, actor_id, actor_login, actor_name, supplier_id, action, entity, entity_id, changes)
       values ($1, $2, $3, $4, $5, 'sign_in', 'sessions', null, $6)`,
      [a.kind, a.id, a.login, a.name, p.kind === 'supplier' ? p.id : null, { device }]);
  }
  return { token, expiresAt };
}

export async function deleteSession(db: Db, token: string) {
  await db.query('delete from sessions where token_hash = $1', [sha256(token)]);
}

export function bearer(req: FastifyRequest): string | null {
  const h = req.headers.authorization;
  return h && h.startsWith('Bearer ') ? h.slice(7) : null;
}

// Resolves the bearer token to a live, active account, or null.
export async function principalFor(db: Db, token: string): Promise<Principal | null> {
  const s = (await db.query(
    `update sessions set last_seen_at = now()
      where token_hash = $1 and (expires_at is null or expires_at > now())
      returning kind, subject_id`, [sha256(token)])).rows[0];
  if (!s) return null;
  if (s.kind === 'staff') {
    const u = (await db.query('select id, name, login, role, active from staff_users where id = $1', [s.subject_id])).rows[0];
    if (!u || !u.active) return null;
    return { kind: 'staff', id: Number(u.id), name: u.name, login: u.login, role: u.role };
  }
  if (s.kind === 'supplier_user') {
    const u = (await db.query(
      `select u.id, u.name, u.job, u.login, u.active, s.id as supplier_id, s.name as supplier, s.status
         from supplier_users u join suppliers s on s.id = u.supplier_id where u.id = $1`, [s.subject_id])).rows[0];
    if (!u || !u.active) return null;
    return { kind: 'supplier', id: Number(u.supplier_id), name: u.supplier, login: u.login, status: u.status,
      owner: false, userId: Number(u.id), userName: u.name, job: u.job };
  }
  const x = (await db.query('select id, name, contact, login, status from suppliers where id = $1', [s.subject_id])).rows[0];
  if (!x) return null;
  return { kind: 'supplier', id: Number(x.id), name: x.name, login: x.login, status: x.status, owner: true, userName: x.contact || x.name };
}

// The person acting, as the audit trail records them.
export function actorOf(p: Principal): Actor {
  if (p.kind === 'staff') return { kind: 'staff', id: p.id, login: p.login, name: p.name };
  if (p.owner === false) return { kind: 'supplier_user', id: p.userId!, login: p.login, name: p.userName ?? p.login };
  return { kind: 'supplier', id: p.id, login: p.login, name: p.userName ?? p.name };
}

// The name saved as "Entered by" on a supplier's record: the sub-user who
// entered it, or for the main login the supplier's contact person (as before).
export const enteredBy = (req: FastifyRequest, s: { contact?: string | null; name: string }) =>
  req.principal?.owner === false && req.principal.userName ? req.principal.userName : (s.contact || s.name);

declare module 'fastify' {
  interface FastifyRequest { principal?: Principal }
}

// preHandler: 401 unless signed in.
export const requireAuth = (db: Db) => async (req: FastifyRequest, reply: FastifyReply) => {
  const t = bearer(req);
  const p = t ? await principalFor(db, t) : null;
  if (!p) return reply.code(401).send({ error: 'Please sign in again.' });
  req.principal = p;
  const store = actorStore.getStore();
  if (store) store.actor = actorOf(p);
};
