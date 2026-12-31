// Recent activity (staff): every entry master suppliers record, newest first,
// in one list, with full details for each entry. Nothing is stored here: the
// list is read from the record tables, so a new entry shows up as soon as it
// is saved. Client request, 10 Dec 2026. Invoices to Dodla and repayments to
// Dodla are not shown: Dodla stopped tracking them (DNP RM, 9 Dec 2026).
// A master supplier's main login sees the same list for its own entries, with
// who entered each, to follow what its sub-users record (15 Dec 2026).
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db.js';
import { fail } from '../http.js';
import { requireAuth, type Principal } from '../auth.js';

// The filter's transaction types. "Payment to farmer" covers both parts of
// Pay farmer: the advance and the payment against items supplied.
export const ACTIVITY_TYPES = ['farmer', 'pay', 'purchase', 'fund', 'own_expense', 'farmer_repayment'] as const;
// One kind per record table; the detail call takes the kind.
export const ACTIVITY_KINDS = ['farmer', 'advance', 'payment', 'purchase', 'fund', 'own_expense', 'farmer_repayment'] as const;
type Kind = (typeof ACTIVITY_KINDS)[number];

// Every branch returns the same columns. `date` is the entry's own date (a
// farmer's is the day it was added, in India time); `at` is when it was saved.
const FEED = `
  select 'farmer' as type, 'farmer' as kind, f.id, f.supplier_id, f.id as farmer_id, (f.created_at at time zone 'Asia/Kolkata')::date as date, f.created_at as at,
         null::numeric as amount, f.by_name as entered_by, concat_ws(' · ', f.code, f.mobile, nullif(concat_ws(', ', nullif(f.village, ''), nullif(f.city, '')), '')) as description
    from farmers f
  union all
  select 'pay', 'advance', a.id, a.supplier_id, a.farmer_id, a.date, a.created_at, a.amount, a.by_name, concat_ws(' · ', 'Advance', a.mode, nullif(a.purpose, '')) from farmer_advances a
  union all
  select 'pay', 'payment', p.id, p.supplier_id, p.farmer_id, p.date, p.created_at, p.amount, p.by_name, concat_ws(' · ', 'Against items supplied', p.mode) from farmer_payments p
  union all
  select 'purchase', 'purchase', p.id, p.supplier_id, p.farmer_id, p.date, p.created_at, p.value, p.by_name,
         concat_ws(' · ', to_char(p.kg / 1000, 'FM999G999G990D00') || ' MT', (select string_agg(distinct m.en, ', ') from purchase_lines l join materials m on m.id = l.material_id where l.purchase_id = p.id))
    from purchases p
  union all
  select 'fund', 'fund', x.id, x.supplier_id, null, x.date, x.created_at, x.amount, x.by_name,
         concat_ws(' · ', case x.kind when 'advance' then 'Funds sent (advance)' else 'Settlement paid' end, 'UTR ' || x.utr) from funds x
  union all
  select 'own_expense', 'own_expense', e.id, e.supplier_id, null, e.date, e.created_at, e.amount, e.by_name,
         concat_ws(' · ', coalesce(c.en, e.category_id), e.mode, nullif(e.remarks, '')) from own_expenses e left join categories c on c.kind = 'supplier' and c.id = e.category_id
  union all
  select 'farmer_repayment', 'farmer_repayment', r.id, r.supplier_id, r.farmer_id, r.date, r.created_at, r.amount, r.by_name, concat_ws(' · ', 'Advance repaid', r.mode) from farmer_repayments r`;

const List = z.object({
  supplierId: z.coerce.number().int().positive().optional(),
  type: z.enum(ACTIVITY_TYPES).optional(),
  by: z.string().trim().min(1).max(60).optional(),      // entered by
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
});
const One = z.object({ kind: z.enum(ACTIVITY_KINDS), id: z.coerce.number().int().positive() });

const num = (v: unknown) => (v == null ? null : Number(v));

export function activityRoutes(app: FastifyInstance, db: Db) {
  const signedIn = requireAuth(db);

  app.get('/activity', { preHandler: signedIn }, async req => {
    const q = List.safeParse(req.query);
    if (!q.success) fail(400, 'Please check the filters.');
    const { type, by, limit, offset } = q.data;
    const supplierId = scope(req.principal!) ?? q.data.supplierId;
    const rows = (await db.query(
      `select a.type, a.kind, a.id, a.supplier_id, s.name as supplier, s.code as supplier_code, a.farmer_id, f.name as farmer, f.code as farmer_code,
              a.date, a.at, a.amount, a.entered_by, a.description, count(*) over () as total
         from (${FEED}) a
         join suppliers s on s.id = a.supplier_id
         left join farmers f on f.id = a.farmer_id
        where ($1::bigint is null or a.supplier_id = $1) and ($2::text is null or a.type = $2) and ($5::text is null or lower(a.entered_by) = lower($5))
        order by a.date desc, a.at desc, a.kind, a.id desc
        limit $3 offset $4`, [supplierId ?? null, type ?? null, limit, offset, by ?? null])).rows;
    const total = rows.length ? Number(rows[0].total) : offset ? (await db.query(
      `select count(*)::int as n from (${FEED}) a where ($1::bigint is null or a.supplier_id = $1) and ($2::text is null or a.type = $2) and ($3::text is null or lower(a.entered_by) = lower($3))`, [supplierId ?? null, type ?? null, by ?? null])).rows[0].n : 0;
    return {
      total,
      items: rows.map(r => ({
        type: r.type, kind: r.kind, id: Number(r.id), supplierId: Number(r.supplier_id), supplier: r.supplier, supplierCode: r.supplier_code,
        farmerId: num(r.farmer_id), farmer: r.farmer ?? null, farmerCode: r.farmer_code ?? null,
        date: r.date, at: r.at, amount: num(r.amount), by: r.entered_by ?? null, description: r.description ?? '',
      })),
    };
  });

  // Everything recorded with one entry, for the detail sheet.
  app.get('/activity/:kind/:id', { preHandler: signedIn }, async req => {
    const p = One.safeParse(req.params);
    if (!p.success) fail(404, 'Entry not found.');
    const sid = scope(req.principal!);
    const r = await detail(db, p.data.kind, p.data.id);
    if (!r || (sid != null && r.supplier.id !== sid)) fail(404, 'Entry not found.');
    return r;
  });
}

// Staff see every supplier (null); a supplier's main login only its own.
// Sub-users follow the books on their screens and do not get this list.
function scope(p: Principal): number | null {
  if (p.kind === 'staff') return null;
  if (p.owner === false) fail(403, 'Only the main login can see all activity.');
  return p.id;
}

const TABLE: Record<Kind, string> = {
  farmer: 'farmers', advance: 'farmer_advances', payment: 'farmer_payments', purchase: 'purchases', fund: 'funds',
  own_expense: 'own_expenses', farmer_repayment: 'farmer_repayments',
};

async function detail(db: Db, kind: Kind, id: number) {
  const x = (await db.query(`select * from ${TABLE[kind]} where id = $1`, [id])).rows[0];
  if (!x) return null;
  const q = (sql: string, args: unknown[] = [id]) => db.query(sql, args).then(r => r.rows);
  const sid = Number(x.supplier_id), fid = kind === 'farmer' ? id : x.farmer_id ? Number(x.farmer_id) : null;
  const [s, f] = await Promise.all([
    q('select id, code, name, trade_name, contact, mobile from suppliers where id = $1', [sid]).then(r => r[0]),
    fid ? q('select * from farmers where id = $1', [fid]).then(r => r[0]) : null,
  ]);
  const lines = (table: string, key: string) => q(`select m.en as material, l.material_id as "materialId", l.qty, l.unit, l.kg, l.rate, l.value from ${table} l join materials m on m.id = l.material_id where l.${key} = $1 order by l.id`);
  const edits = (k: 'advance' | 'payment' | 'repayment') => q(`select by_name as "by", at, from_amount as "fromAmount", to_amount as "toAmount", from_date as "fromDate", to_date as "toDate", from_mode as "fromMode", to_mode as "toMode", note from entry_edits where entry_kind = $1 and entry_id = $2 order by at`, [k, id]);

  // the record's own fields, named for the app
  let record: Record<string, unknown>, extra: Record<string, unknown> = {};
  // who entered it: the name, and the user ID and kind of login (audit trail)
  const base = { id, date: x.date ?? null, at: x.created_at, by: x.by_name ?? null, byLogin: x.created_by_login ?? null, byKind: x.created_by_kind ?? null, remarks: x.remarks ?? null };
  switch (kind) {
    case 'farmer':
      record = { ...base, date: null };
      break;
    case 'advance':
      record = { ...base, amount: Number(x.amount), mode: x.mode, purpose: x.purpose };
      extra = { edits: await edits('advance') };
      break;
    case 'payment':
      record = { ...base, amount: Number(x.amount), mode: x.mode };
      extra = { edits: await edits('payment') };
      break;
    case 'farmer_repayment':
      record = { ...base, amount: Number(x.amount), mode: x.mode };
      extra = { edits: await edits('repayment') };
      break;
    case 'purchase':
      record = { ...base, amount: Number(x.value), kg: Number(x.kg), scanned: x.scanned, editedBy: x.edited_by, editedAt: x.edited_at };
      extra = { lines: await lines('purchase_lines', 'purchase_id') };
      break;
    case 'fund':
      record = { ...base, kind: x.kind, amount: Number(x.amount), utr: x.utr, bankAccount: x.bank_account, purpose: x.purpose };
      break;
    case 'own_expense': {
      const c = (await q(`select en from categories where kind = 'supplier' and id = $1`, [x.category_id]))[0];
      record = { ...base, amount: Number(x.amount), mode: x.mode, categoryId: x.category_id, category: c?.en ?? x.category_id, status: x.status };
      break;
    }
  }
  return {
    kind,
    supplier: { id: sid, code: s.code, name: s.name, tradeName: s.trade_name, contact: s.contact, mobile: s.mobile },
    farmer: f ? {
      id: Number(f.id), code: f.code, name: f.name, mobile: f.mobile, village: f.village, city: f.city, state: f.state, active: f.active,
      bank: { name: f.bank_name, acctLast4: f.bank_acct_last4, ifsc: f.bank_ifsc, holder: f.bank_holder }, by: f.by_name, joinedAt: f.created_at,
    } : null,
    record,
    ...extra,
  };
}
