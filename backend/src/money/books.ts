// Reads the records the ledgers need and computes them (ledger.ts).
import type { FastifyRequest } from 'fastify';
import type pg from 'pg';
import { fail } from '../http.js';
import { fledOf, settleOf, utilOf, type FAdv, type FPay, type FRep, type FSup } from './ledger.js';

type Q = pg.Pool | pg.PoolClient;
const TS = `extract(epoch from created_at) * 1000000`; // microseconds: orders same-date records

export async function supplierBooks(q: Q, sid: number) {
  const one = (sql: string) => q.query(sql, [sid]).then(r => r.rows);
  const [funds, invs, adjs, reps, own, fadv, frep] = await Promise.all([
    one('select kind, amount from funds where supplier_id = $1'),
    one('select status, total, kg, accepted_value as "acceptedValue", accepted_kg as "acceptedKg" from invoices where supplier_id = $1'),
    one('select dir, amount from adjustments where supplier_id = $1'),
    one('select status, amount from supplier_repayments where supplier_id = $1'),
    one('select status, amount from own_expenses where supplier_id = $1'),
    one('select amount from farmer_advances where supplier_id = $1'),
    one('select amount from farmer_repayments where supplier_id = $1'),
  ]);
  return { util: utilOf(funds, fadv, frep, own), settle: settleOf(funds, invs, adjs, reps) };
}

export async function farmerLedger(q: Q, fid: number) {
  const one = <T>(sql: string) => q.query(sql, [fid]).then(r => r.rows as T[]);
  const [adv, sup, rep, pay] = await Promise.all([
    one<FAdv & { id: string }>(`select id, date, amount, ${TS} as ts from farmer_advances where farmer_id = $1`),
    one<FSup & { id: string }>(`select id, date, value, kg, ${TS} as ts from purchases where farmer_id = $1`),
    one<FRep & { id: string }>(`select id, date, amount, ${TS} as ts from farmer_repayments where farmer_id = $1`),
    one<FPay & { id: string }>(`select id, date, amount, ${TS} as ts from farmer_payments where farmer_id = $1`),
  ]);
  return fledOf(adv, sup, rep, pay);
}

// Every farmer of a supplier with their balance, in four queries.
export async function farmerRoll(q: Q, sid: number) {
  const one = (sql: string) => q.query(sql, [sid]).then(r => r.rows);
  const [adv, sup, rep, pay] = await Promise.all([
    one(`select farmer_id, date, amount, ${TS} as ts from farmer_advances where supplier_id = $1`),
    one(`select farmer_id, date, value, kg, ${TS} as ts from purchases where supplier_id = $1`),
    one(`select farmer_id, date, amount, ${TS} as ts from farmer_repayments where supplier_id = $1`),
    one(`select farmer_id, date, amount, ${TS} as ts from farmer_payments where supplier_id = $1`),
  ]);
  const by = (rows: any[]) => { const m = new Map<string, any[]>(); for (const r of rows) m.set(String(r.farmer_id), [...(m.get(String(r.farmer_id)) ?? []), r]); return m; };
  const A = by(adv), S = by(sup), R = by(rep), P = by(pay);
  return (fid: number) => fledOf(A.get(String(fid)) ?? [], S.get(String(fid)) ?? [], R.get(String(fid)) ?? [], P.get(String(fid)) ?? []);
}

// Locks the supplier row for the rest of the transaction, so checks such as
// "advance ≤ Dodla funds in hand" cannot be beaten by two requests at once.
export async function lockSupplier(c: pg.PoolClient, sid: number) {
  const s = (await c.query('select id, status, name, contact from suppliers where id = $1 for update', [sid])).rows[0];
  if (!s) fail(404, 'Supplier not found.');
  return s as { id: string; status: string; name: string; contact: string | null };
}

// The signed-in supplier's id, for supplier-only routes.
export function mySupplierId(req: FastifyRequest): number {
  const p = req.principal!;
  if (p.kind !== 'supplier') fail(403, 'Only master suppliers can do this.');
  return p.id;
}

// Records may be added only by an approved, active supplier (web app rule).
export async function lockActiveSupplier(c: pg.PoolClient, sid: number) {
  const s = await lockSupplier(c, sid);
  if (s.status !== 'Active') fail(403, 'Only approved, active master suppliers can add records.');
  return s;
}

// The farmer, if the caller may see it: its own supplier, or any staff member.
export async function farmerFor(q: Q, req: FastifyRequest, fid: number) {
  const f = (await q.query('select * from farmers where id = $1', [fid])).rows[0];
  const p = req.principal!;
  if (!f || (p.kind === 'supplier' && Number(f.supplier_id) !== p.id)) fail(404, 'Farmer not found.');
  return f;
}
