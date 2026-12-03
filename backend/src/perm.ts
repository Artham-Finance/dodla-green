import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Db } from './db.js';
import { requireAuth, type Principal, type Role } from './auth.js';

// The web app's permission matrix (src/a_core.js `can`), enforced here.
//   master: Admin only               — users, master lists, passwords
//   decide: Admin, Management        — approve / reject / suspend suppliers, register suppliers
//   pay:    Admin, Accounts          — funds
//   docs:   Admin, Management        — see KYC documents
export type Perm = 'master' | 'decide' | 'pay' | 'docs';
const MATRIX: Record<Perm, Role[]> = {
  master: ['admin'],
  decide: ['admin', 'management'],
  pay: ['admin', 'accounts'],
  docs: ['admin', 'management'],
};

export const can = (p: Principal | undefined, perm: Perm) =>
  !!p && p.kind === 'staff' && !!p.role && MATRIX[perm].includes(p.role);

// preHandlers ---------------------------------------------------------------
const NO_ROLE = 'Your role cannot make this change.';

export const staffOnly = (db: Db, perm?: Perm) => async (req: FastifyRequest, reply: FastifyReply) => {
  await requireAuth(db)(req, reply);
  if (reply.sent) return;
  if (req.principal?.kind !== 'staff') return reply.code(403).send({ error: 'Only Dodla staff can do this.' });
  if (perm && !can(req.principal, perm)) return reply.code(403).send({ error: NO_ROLE });
};

export const supplierOnly = (db: Db) => async (req: FastifyRequest, reply: FastifyReply) => {
  await requireAuth(db)(req, reply);
  if (reply.sent) return;
  if (req.principal?.kind !== 'supplier') return reply.code(403).send({ error: 'Only master suppliers can do this.' });
};
