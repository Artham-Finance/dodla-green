import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Db } from './db.js';

export type Kind = 'staff' | 'supplier';
export type Device = 'phone' | 'computer';
export type Role = 'admin' | 'management' | 'accounts';

export interface Principal {
  kind: Kind;
  id: number;
  name: string;
  login: string;
  role?: Role;            // staff only
  status?: string;        // supplier only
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

export async function createSession(db: Db, kind: Kind, subjectId: number, device: Device) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = device === 'computer' ? nextMidnightIST() : null;
  await db.query(
    'insert into sessions (token_hash, kind, subject_id, device, expires_at) values ($1, $2, $3, $4, $5)',
    [sha256(token), kind, subjectId, device, expiresAt],
  );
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
  const x = (await db.query('select id, name, login, status from suppliers where id = $1', [s.subject_id])).rows[0];
  if (!x) return null;
  return { kind: 'supplier', id: Number(x.id), name: x.name, login: x.login, status: x.status };
}

declare module 'fastify' {
  interface FastifyRequest { principal?: Principal }
}

// preHandler: 401 unless signed in.
export const requireAuth = (db: Db) => async (req: FastifyRequest, reply: FastifyReply) => {
  const t = bearer(req);
  const p = t ? await principalFor(db, t) : null;
  if (!p) return reply.code(401).send({ error: 'Please sign in again.' });
  req.principal = p;
};
