// The audit trail (client request, 15 Dec 2026): who created, changed,
// approved or signed in, and when, at the level of the individual user. The
// rows are written by database triggers (migration 006); this only reads them.
// Dodla staff see everything; a master supplier's main login sees its own
// business (its team's actions and Dodla's on its records); sub-users none.
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db.js';
import { requireAuth } from '../auth.js';
import { fail, inr } from '../http.js';

export const ENTITY: Record<string, string> = {
  farmers: 'Farmer', farmer_advances: 'Advance to farmer', farmer_payments: 'Payment to farmer',
  farmer_repayments: 'Repayment by farmer', purchases: 'Purchase from farmer', own_expenses: 'Own expense',
  funds: 'Funds from Dodla', adjustments: 'Adjustment', suppliers: 'Master supplier', supplier_users: 'Sub-user',
  attachments: 'Attachment', supplier_documents: 'KYC document', staff_users: 'Dodla user', materials: 'Material',
  categories: 'Expense category', bank_accounts: 'Dodla bank account', sessions: 'Sign-in',
};
export const ACTION: Record<string, string> = {
  create: 'Created', edit: 'Changed', status: 'Status changed', switch_off: 'Switched off', switch_on: 'Switched on',
  password: 'Password changed', sign_in: 'Signed in', delete: 'Deleted',
};
const MONEY = new Set(['amount', 'value', 'total']);
// bookkeeping fields that say nothing new to a reader
const QUIET = /^(id|supplier_id|created_at|created_by_.*|approved_by_.*|approved_at|edited_by|edited_at|by_name|by_staff_id|stored_name|uploaded_by_.*|self_registered)$/;

const List = z.object({
  supplierId: z.coerce.number().int().positive().optional(),
  actor: z.string().trim().min(1).max(100).optional(),          // user ID
  entity: z.string().refine(v => v in ENTITY).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
});

// staff: any supplier (or none); main login: its own; sub-users: not allowed
function scope(req: FastifyRequest, asked?: number): number | null {
  const p = req.principal!;
  if (p.kind === 'staff') return asked ?? null;
  if (p.owner === false) fail(403, 'Only the main login can see the audit trail.');
  return p.id;
}

const show = (field: string, v: unknown) =>
  v == null || v === '' ? '—' : MONEY.has(field) && typeof v === 'number' ? inr(v) : typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v);

// one plain line for a row
function describe(r: { action: string; entity: string; changes: Record<string, any> | null }, farmer?: string) {
  const c = r.changes ?? {};
  const who = farmer ? ` · ${farmer}` : '';
  if (r.action === 'sign_in') return `Signed in on a ${c.device ?? 'phone'}`;
  if (r.action === 'password') return 'Password changed';
  if (r.action === 'switch_off' || r.action === 'switch_on') return `${c.name?.[1] ?? ''}`.trim();
  if (r.action === 'create' || r.action === 'delete') {
    const amt = c.amount ?? c.value;
    const name = c.name ?? c.label ?? c.en ?? c.type ?? '';
    const code = c.code ? `${c.code} · ` : '';
    return [code + name, amt != null ? inr(Number(amt)) : '', c.mode ?? '', c.utr ? 'UTR ' + c.utr : ''].filter(Boolean).join(' · ')
      // a deleted record is gone, so its farmer and the reason are kept with the row
      + (who || (c.farmer_name ? ` · ${c.farmer_name}` : '')) + (c.reason ? ` · Reason: ${c.reason}` : '');
  }
  const parts = Object.entries(c).filter(([k]) => !QUIET.test(k))
    .map(([k, [a, b]]) => `${k.replace(/_/g, ' ')}: ${show(k, a)} → ${show(k, b)}`);
  return (parts.join('; ') || 'Details changed') + who;
}

// farmer names for the farmer records on a page, by table and id
async function farmersFor(db: Db, rows: any[]) {
  const out = new Map<string, string>();
  for (const t of ['farmer_advances', 'farmer_payments', 'farmer_repayments', 'purchases']) {
    const ids = rows.filter(r => r.entity === t && r.entity_id).map(r => r.entity_id);
    if (!ids.length) continue;
    const q = await db.query(`select x.id::text as id, f.name from ${t} x join farmers f on f.id = x.farmer_id where x.id::text = any($1)`, [ids]);
    for (const r of q.rows) out.set(`${t}:${r.id}`, r.name);
  }
  return out;
}

export function auditRoutes(app: FastifyInstance, db: Db) {
  const signedIn = requireAuth(db);

  app.get('/audit', { preHandler: signedIn }, async req => {
    const q = List.safeParse(req.query);
    if (!q.success) fail(400, 'Please check the filters.');
    const v = q.data, sid = scope(req, v.supplierId);
    const where = `($1::bigint is null or a.supplier_id = $1) and ($2::text is null or lower(a.actor_login) = lower($2))
      and ($3::text is null or a.entity = $3)
      and ($4::date is null or a.at >= ($4::date)::timestamp at time zone 'Asia/Kolkata')
      and ($5::date is null or a.at < ($5::date + 1)::timestamp at time zone 'Asia/Kolkata')`;
    const args = [sid, v.actor ?? null, v.entity ?? null, v.from ?? null, v.to ?? null];
    const rows = (await db.query(
      `select a.*, s.name as supplier, s.code as supplier_code, count(*) over () as total
         from audit_log a left join suppliers s on s.id = a.supplier_id
        where ${where} order by a.at desc, a.id desc limit $6 offset $7`, [...args, v.limit, v.offset])).rows;
    const total = rows.length ? Number(rows[0].total) : (await db.query(`select count(*)::int as n from audit_log a where ${where}`, args)).rows[0].n;
    const farmers = await farmersFor(db, rows);
    return {
      total,
      items: rows.map(r => ({
        id: Number(r.id), at: r.at,
        actor: { kind: r.actor_kind, id: r.actor_id == null ? null : Number(r.actor_id), login: r.actor_login, name: r.actor_name },
        action: r.action, actionLabel: ACTION[r.action] ?? r.action,
        entity: r.entity, entityLabel: ENTITY[r.entity] ?? r.entity, entityId: r.entity_id,
        supplierId: r.supplier_id == null ? null : Number(r.supplier_id), supplier: r.supplier ?? null, supplierCode: r.supplier_code ?? null,
        summary: describe(r, farmers.get(`${r.entity}:${r.entity_id}`)),
        changes: r.changes,
      })),
    };
  });

  // the people who appear in the trail, for the "who" filter
  app.get('/audit/people', { preHandler: signedIn }, async req => {
    const sid = scope(req, z.coerce.number().int().positive().optional().parse((req.query as { supplierId?: string }).supplierId));
    return (await db.query(
      `select actor_kind as kind, actor_login as login, max(actor_name) as name, max(at) as "lastAt"
         from audit_log where ($1::bigint is null or supplier_id = $1) and actor_kind <> 'system'
        group by actor_kind, actor_login order by max(actor_name)`, [sid])).rows;
  });
}
