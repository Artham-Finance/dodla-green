// The supplier ↔ Dodla side: books (the three ledgers and their entries),
// own expenses, invoices, funds and settlements, adjustments, and repayments
// to Dodla. Rules and wording follow the web app (src/e_events.js sOwn, sInv,
// sSrep, mFund, mAdj, mInvRev, mInvEdit, mSrepRev).
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { tx, type Db, type Tx } from '../db.js';
import { enteredBy, requireAuth } from '../auth.js';
import { fail, inr, round2, round3, todayIST } from '../http.js';
import { can, staffOnly } from '../perm.js';
import { farmerRoll, lockActiveSupplier, lockSupplier, mySupplierId, supplierBooks } from '../money/books.js';
import { Lines, linesWithKg } from './farmers.js';

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d => !Number.isNaN(Date.parse(d)), 'Choose a valid date.');
const Amount = z.number().positive().max(1e10).transform(round2);
const Id = z.object({ id: z.coerce.number().int().positive() });
const opt = z.string().trim().max(500).optional().transform(v => v || null);
const posText = (n: number) => (Math.abs(n) < 1 ? 'Settled' : n > 0 ? 'Dodla owes ' + inr(n) : 'Advance with supplier ' + inr(-n));
// Removed 9 Dec 2026 (client): Dodla tracks only funds sent, advances to farmers, farmer repayments and
// purchases from farmers. Invoices to Dodla, settlement payments, adjustments and repayments to Dodla can
// no longer be created or decided; past records stay readable for older app builds.
const gone = (): never => fail(410, 'This is no longer part of the app. Dodla tracks funds, farmer advances, repayments and purchases only.');

// The supplier a request is about: a supplier's own; staff name it.
function scopeSupplier(req: FastifyRequest, sid?: number): number {
  const p = req.principal!;
  if (p.kind === 'supplier') return p.id;
  if (!sid) fail(400, 'Choose the master supplier.');
  return sid;
}

async function books(db: Db | Tx, sid: number) {
  const q = (sql: string) => db.query(sql, [sid]).then(r => r.rows);
  const [b, roll, farmers, funds, invoices, adjustments, repayments, own] = await Promise.all([
    supplierBooks(db, sid), farmerRoll(db, sid), q('select id from farmers where supplier_id = $1'),
    q(`select id, kind, date, amount, utr, bank_account as "bankAccount", purpose, remarks, by_name as "by", created_at as "at" from funds where supplier_id = $1 order by date desc, created_at desc`),
    q(`select id, inv_no as "invNo", date, total, kg, status, accepted_kg as "acceptedKg", accepted_value as "acceptedValue", note, remarks, created_at as "at" from invoices where supplier_id = $1 order by date desc, created_at desc`),
    q(`select id, dir, amount, date, reason, by_name as "by", created_at as "at" from adjustments where supplier_id = $1 order by date desc, created_at desc`),
    q(`select id, date, amount, mode, utr, status, note, by_name as "by", created_at as "at" from supplier_repayments where supplier_id = $1 order by date desc, created_at desc`),
    q(`select e.id, e.category_id as "categoryId", c.en as category, e.date, e.amount, e.mode, e.remarks, e.status, e.created_at as "at"
         from own_expenses e left join categories c on c.kind = 'supplier' and c.id = e.category_id where e.supplier_id = $1 order by e.date desc, e.created_at desc`),
  ]);
  const L = farmers.map(f => roll(Number(f.id)));
  const total = (k: 'outstanding' | 'payable' | 'supKg' | 'supVal' | 'adv') => round2(L.reduce((a, x) => a + x[k], 0));
  const num = (r: any) => ({ ...r, id: Number(r.id) });
  return {
    // Home card: Dodla funds still with the supplier
    fundsInHand: { received: b.util.recv, advancesGiven: b.util.advGiven, repaidByFarmers: b.util.repaid, givenToFarmers: b.util.toFarmers, ownExpenses: b.util.ownExp, available: b.util.avail },
    // Own account: what is owed to Dodla (net < 0) or what Dodla owes (net > 0)
    account: { ...b.settle, position: posText(b.settle.net) },
    farmers: { count: farmers.length, advanceOutstanding: total('outstanding'), payableToFarmers: total('payable'), kgBought: total('supKg'), valueBought: total('supVal') },
    funds: funds.map(num), invoices: invoices.map(num), adjustments: adjustments.map(num), repayments: repayments.map(num), ownExpenses: own.map(num),
  };
}

export function booksRoutes(app: FastifyInstance, db: Db) {
  const signedIn = requireAuth(db);

  app.get('/me/books', { preHandler: signedIn }, async req => books(db, mySupplierId(req)));
  app.get('/suppliers/:id/books', { preHandler: staffOnly(db) }, async req => books(db, Id.parse(req.params).id));

  // Funds position: every supplier at a glance (staff).
  app.get('/funds-position', { preHandler: staffOnly(db) }, async () => {
    const sups = (await db.query(`select id, code, name, status from suppliers where status in ('Active', 'Suspended') order by name`)).rows;
    const bought = new Map((await db.query(`select supplier_id, coalesce(sum(kg), 0) kg, coalesce(sum(value), 0) val from purchases group by supplier_id`)).rows.map(r => [String(r.supplier_id), { kg: Number(r.kg), val: Number(r.val) }]));
    const rows = await Promise.all(sups.map(async s => {
      const b = await supplierBooks(db, Number(s.id)), p = bought.get(String(s.id)) ?? { kg: 0, val: 0 };
      return { id: Number(s.id), code: s.code, name: s.name, status: s.status, disbursed: b.util.recv, advancesGiven: b.util.advGiven, repaidByFarmers: b.util.repaid, toFarmers: b.util.toFarmers, ownExpenses: b.util.ownExp, available: b.util.avail, kgBought: round3(p.kg), valueBought: round2(p.val),
        // kept for app builds from before 9 Dec 2026
        net: b.settle.net, pendingInvoices: 0, pendingRepayments: 0 };
    }));
    const t = (k: 'disbursed' | 'advancesGiven' | 'repaidByFarmers' | 'toFarmers' | 'ownExpenses' | 'available' | 'kgBought' | 'valueBought') => round2(rows.reduce((a, r) => a + r[k], 0));
    return { totals: { disbursed: t('disbursed'), advancesGiven: t('advancesGiven'), repaidByFarmers: t('repaidByFarmers'), toFarmers: t('toFarmers'), ownExpenses: t('ownExpenses'), available: t('available'), kgBought: t('kgBought'), valueBought: t('valueBought') }, suppliers: rows };
  });

  // ── own expenses (supplier; status Recorded, no Dodla approval) ──
  const Own = z.object({ categoryId: z.string().min(1).max(40), amount: Amount, date: Day.optional(), mode: z.enum(['Cash', 'UPI', 'Others']), remarks: opt });
  app.post('/own-expenses', { preHandler: signedIn }, async (req, reply) => {
    const sid = mySupplierId(req);
    const b = Own.safeParse(req.body);
    if (!b.success) fail(400, (req.body as any)?.categoryId ? 'Enter the amount.' : 'Choose the category.');
    const r = await tx(db, async c => {
      const s = await lockActiveSupplier(c, sid);
      const cat = (await c.query(`select en, active from categories where kind = 'supplier' and id = $1`, [b.data.categoryId])).rows[0];
      if (!cat || !cat.active) fail(400, 'Choose the category.');
      const x = (await c.query(`insert into own_expenses (supplier_id, category_id, date, amount, mode, remarks, by_name) values ($1,$2,$3,$4,$5,$6,$7) returning id`,
        [sid, b.data.categoryId, b.data.date ?? todayIST(), b.data.amount, b.data.mode, b.data.remarks, enteredBy(req, s)])).rows[0];
      return { id: Number(x.id), category: cat.en };
    });
    return reply.code(201).send({ id: r.id, message: { code: '{c} {a} saved', params: { c: r.category, a: inr(b.data.amount) } } });
  });

  // ── invoices ──
  const invView = async (q: Db | Tx, id: number) => {
    const i = (await q.query(`select i.*, s.name as supplier, s.code as supplier_code from invoices i join suppliers s on s.id = i.supplier_id where i.id = $1`, [id])).rows[0];
    if (!i) return null;
    const [lines, hist] = await Promise.all([
      q.query(`select l.material_id as "materialId", m.en as material, l.qty, l.unit, l.kg, l.rate, l.value from invoice_lines l join materials m on m.id = l.material_id where l.invoice_id = $1 order by l.id`, [id]).then(r => r.rows),
      q.query(`select status, by_name as "by", at, note from invoice_history where invoice_id = $1 order by at, id`, [id]).then(r => r.rows),
    ]);
    return { id, supplierId: Number(i.supplier_id), supplier: i.supplier, supplierCode: i.supplier_code, invNo: i.inv_no, date: i.date, total: i.total, kg: i.kg, status: i.status, acceptedKg: i.accepted_kg, acceptedValue: i.accepted_value, note: i.note, remarks: i.remarks, scanned: i.scanned, lines, history: hist };
  };
  const visible = <T extends { supplierId: number }>(req: FastifyRequest, inv: T | null): T => {
    const p = req.principal!;
    if (!inv || (p.kind === 'supplier' && inv.supplierId !== p.id)) fail(404, 'Invoice not found.');
    return inv!;
  };
  const writeLines = async (c: Tx, id: number, lines: Awaited<ReturnType<typeof linesWithKg>>) => {
    await c.query('delete from invoice_lines where invoice_id = $1', [id]);
    for (const l of lines) await c.query(`insert into invoice_lines (invoice_id, material_id, qty, unit, kg, rate, value) values ($1,$2,$3,$4,$5,$6,$7)`, [id, l.materialId, l.qty, l.unit, l.kg, l.rate, l.value]);
  };
  const dupNo = async (c: Tx, sid: number, no: string, except = 0) =>
    (await c.query('select 1 from invoices where supplier_id = $1 and lower(inv_no) = lower($2) and id <> $3', [sid, no, except])).rowCount;

  app.get('/invoices', { preHandler: staffOnly(db) }, async req => {
    const q = z.object({ status: z.enum(['Submitted', 'Clarification needed', 'Accepted', 'Rejected']).optional(), supplierId: z.coerce.number().int().positive().optional() }).parse(req.query);
    const rows = (await db.query(
      `select i.id, i.inv_no as "invNo", i.date, i.total, i.kg, i.status, i.accepted_kg as "acceptedKg", i.accepted_value as "acceptedValue", i.scanned, s.id as "supplierId", s.name as supplier
         from invoices i join suppliers s on s.id = i.supplier_id
        where ($1::text is null or i.status = $1) and ($2::bigint is null or i.supplier_id = $2)
        order by case i.status when 'Submitted' then 0 when 'Clarification needed' then 1 else 2 end, i.date desc`, [q.status ?? null, q.supplierId ?? null])).rows;
    // material lines, for the supply-by-month and material views
    const lines = rows.length ? (await db.query(
      `select l.invoice_id, l.material_id as "materialId", m.en as material, l.qty, l.unit, l.kg, l.rate, l.value
         from invoice_lines l join materials m on m.id = l.material_id where l.invoice_id = any($1::bigint[]) order by l.id`, [rows.map(r => r.id)])).rows : [];
    const by = new Map<string, any[]>();
    for (const { invoice_id, ...l } of lines) { const k = String(invoice_id); if (!by.has(k)) by.set(k, []); by.get(k)!.push(l); }
    return rows.map(r => ({ ...r, id: Number(r.id), supplierId: Number(r.supplierId), lines: by.get(String(r.id)) ?? [] }));
  });
  app.get('/invoices/:id', { preHandler: signedIn }, async req => visible(req, await invView(db, Id.parse(req.params).id)));

  const NewInv = z.object({ invNo: z.string().trim().max(60), date: Day.optional(), lines: Lines, remarks: opt, scanned: z.boolean().default(false) });
  const linesErr = (e: z.ZodError) => (e.issues.some(i => i.path.includes('value')) ? 'Enter the value.' : e.issues.some(i => i.path[0] === 'invNo') ? 'Enter the invoice number.' : 'Enter the quantity.');
  app.post('/invoices', { preHandler: signedIn }, async (req, reply) => {
    gone();
    const sid = mySupplierId(req);
    const b = NewInv.safeParse(req.body);
    if (!b.success) fail(400, linesErr(b.error));
    if (!b.data.invNo) fail(400, 'Enter the invoice number.');
    const id = await tx(db, async c => {
      const s = await lockActiveSupplier(c, sid);
      if (await dupNo(c, sid, b.data.invNo)) fail(409, 'You have already submitted invoice {n}.', { n: b.data.invNo });
      const lines = await linesWithKg(c, b.data.lines);
      const total = round2(lines.reduce((a, l) => a + l.value, 0)), kg = round3(lines.reduce((a, l) => a + l.kg, 0));
      const i = (await c.query(`insert into invoices (supplier_id, inv_no, date, total, kg, remarks, scanned) values ($1,$2,$3,$4,$5,$6,$7) returning id`,
        [sid, b.data.invNo, b.data.date ?? todayIST(), total, kg, b.data.remarks, b.data.scanned])).rows[0];
      await writeLines(c, Number(i.id), lines);
      await c.query(`insert into invoice_history (invoice_id, status, by_name) values ($1, 'Submitted', $2)`, [i.id, enteredBy(req, s)]);
      return Number(i.id);
    });
    const inv = (await invView(db, id))!;
    return reply.code(201).send({ ...inv, message: { code: 'Invoice {n} ({a}) sent to Dodla', params: { n: inv.invNo, a: inr(inv.total) } } });
  });

  // Edit: the supplier while Submitted / Clarification needed (a reply is
  // required for a clarification); Dodla (decide) any invoice not rejected,
  // with a reason, and the accepted figures for an accepted one.
  const EditInv = NewInv.extend({ why: z.string().trim().max(500).optional(), acceptedKg: z.number().positive().optional(), acceptedValue: z.number().positive().optional() });
  app.patch('/invoices/:id', { preHandler: signedIn }, async req => {
    gone();
    const { id } = Id.parse(req.params), p = req.principal!;
    const b = EditInv.safeParse(req.body);
    if (!b.success) fail(400, linesErr(b.error));
    if (!b.data.invNo) fail(400, 'Enter the invoice number.');
    await tx(db, async c => {
      const cur = visible(req, await invView(c, id));
      await lockSupplier(c, cur.supplierId);
      const used = new Set(cur.lines.map(l => l.materialId));
      const lines = await linesWithKg(c, b.data.lines, used);
      const total = round2(lines.reduce((a, l) => a + l.value, 0)), kg = round3(lines.reduce((a, l) => a + l.kg, 0));
      if (p.kind === 'supplier') {
        await lockActiveSupplier(c, p.id);
        if (await dupNo(c, p.id, b.data.invNo, id)) fail(409, 'You have already submitted invoice {n}.', { n: b.data.invNo });
        if (!['Submitted', 'Clarification needed'].includes(cur.status)) fail(409, 'Dodla has already accepted this invoice. It cannot be changed now.');
        const clar = cur.status === 'Clarification needed';
        if (clar && !b.data.remarks) fail(400, 'Write a reply for Dodla.');
        const by = (await c.query('select coalesce(contact, name) n from suppliers where id = $1', [p.id])).rows[0].n;
        await c.query(`update invoices set inv_no = $2, date = $3, total = $4, kg = $5, remarks = $6, status = 'Submitted' where id = $1`, [id, b.data.invNo, b.data.date ?? cur.date, total, kg, b.data.remarks]);
        await c.query(`insert into invoice_history (invoice_id, status, by_name, note) values ($1, 'Submitted', $2, $3)`, [id, by, clar ? 'Reply: ' + b.data.remarks : 'Edited by the supplier']);
      } else {
        if (!can(p, 'decide')) fail(403, 'Your role cannot make this change.');
        if (cur.status === 'Rejected') fail(409, 'A rejected invoice cannot be edited.');
        if (await dupNo(c, cur.supplierId, b.data.invNo, id)) fail(409, 'This supplier already has invoice {n}.', { n: b.data.invNo });
        if (!b.data.why) fail(400, 'Write the reason for the change. The master supplier sees it in the history.');
        let acceptedKg = cur.acceptedKg, acceptedValue = cur.acceptedValue;
        if (cur.status === 'Accepted') {
          // accepted in full and left as is: follows the new totals (web app rule)
          const wasFull = Math.abs(cur.acceptedKg - cur.kg) < 0.5 && Math.abs(cur.acceptedValue - cur.total) < 0.5;
          acceptedKg = b.data.acceptedKg ?? (wasFull ? kg : cur.acceptedKg);
          acceptedValue = b.data.acceptedValue ?? (wasFull ? total : cur.acceptedValue);
          if (acceptedValue > total + 0.5 || acceptedKg > kg + 0.5) fail(400, 'The accepted quantity and value cannot be more than the invoice.');
        }
        await c.query(`update invoices set inv_no = $2, date = $3, total = $4, kg = $5, accepted_kg = $6, accepted_value = $7 where id = $1`,
          [id, b.data.invNo, b.data.date ?? cur.date, total, kg, round3(acceptedKg), round2(acceptedValue)]);
        const change = inr(cur.total) !== inr(total) ? ` · ${inr(cur.total)} → ${inr(total)}` : '';
        await c.query(`insert into invoice_history (invoice_id, status, by_name, note) values ($1, $2, $3, $4)`, [id, cur.status, p.name, `Edited by Dodla: ${b.data.why}${change}`]);
      }
      await writeLines(c, id, lines);
    });
    return invView(db, id);
  });

  // Review (decide): accept (possibly at a reduced value, with a note),
  // reject, or ask for details. Only invoices waiting for Dodla.
  const Review = z.object({ decision: z.enum(['Accepted', 'Rejected', 'Clarification needed']), kg: z.number().positive().optional(), value: z.number().positive().optional(), note: z.string().trim().max(1000).default('') });
  app.post('/invoices/:id/review', { preHandler: staffOnly(db, 'decide') }, async req => {
    gone();
    const { id } = Id.parse(req.params);
    const b = Review.safeParse(req.body);
    if (!b.success) fail(400, 'Choose a decision.');
    const { decision, note } = b.data;
    await tx(db, async c => {
      const cur = (await invView(c, id)) ?? fail(404, 'Invoice not found.');
      await lockSupplier(c, cur.supplierId);
      if (!['Submitted', 'Clarification needed'].includes(cur.status)) fail(409, 'This invoice has already been decided.');
      let akg = 0, aval = 0;
      if (decision === 'Accepted') {
        akg = b.data.kg ?? 0; aval = b.data.value ?? 0;
        if (!akg || !aval) fail(400, 'Enter the accepted quantity and value.');
        if (aval > cur.total + 0.5 || akg > cur.kg + 0.5) fail(400, 'The accepted quantity and value cannot be more than the invoice.');
        if ((Math.abs(aval - cur.total) > 0.5 || Math.abs(akg - cur.kg) > 0.5) && !note) fail(400, 'Add a note explaining why the accepted quantity or value differs from the invoice.');
      } else if (!note) fail(400, 'Add a note so the master supplier knows what to fix.');
      await c.query(`update invoices set status = $2, accepted_kg = $3, accepted_value = $4, note = $5 where id = $1`,
        [id, decision, round3(akg), round2(aval), note || (decision === 'Accepted' ? 'Weighment matches the invoice' : '')]);
      await c.query(`insert into invoice_history (invoice_id, status, by_name, note) values ($1, $2, $3, $4)`,
        [id, decision, req.principal!.name, (note ? note + ' · ' : '') + (decision === 'Accepted' ? 'accepted ' + inr(aval) : '')]);
    });
    const inv = (await invView(db, id))!;
    return { ...inv, position: posText((await supplierBooks(db, inv.supplierId)).settle.net) };
  });

  // ── funds from Dodla (pay): advance, or settlement capped at what Dodla owes ──
  const Fund = z.object({ supplierId: z.number().int().positive(), kind: z.enum(['advance', 'settlement']).default('advance'), amount: Amount, date: Day.optional(), utr: z.string().trim().toUpperCase().max(40), bankAccount: opt, purpose: opt, remarks: opt });
  app.post('/funds', { preHandler: staffOnly(db, 'pay') }, async (req, reply) => {
    const b = Fund.safeParse(req.body);
    if (!b.success) fail(400, (req.body as any)?.supplierId ? 'Enter the amount.' : 'Choose the master supplier.');
    const v = b.data;
    if (v.kind === 'settlement') gone(); // settlement payments were removed (9 Dec 2026)
    if (!v.utr) fail(400, 'Enter the UTR. A record without a bank reference is not proof of payment.');
    const r = await tx(db, async c => {
      const s = await lockSupplier(c, v.supplierId);
      if (!['Active', 'Suspended'].includes(s.status)) fail(409, 'Funds can be sent only to an approved master supplier.');
      const x = (await c.query(`insert into funds (supplier_id, kind, date, amount, utr, bank_account, purpose, remarks, by_staff_id, by_name) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,
        [v.supplierId, v.kind, v.date ?? todayIST(), v.amount, v.utr, v.bankAccount, v.purpose, v.remarks, req.principal!.id, req.principal!.name])).rows[0];
      return { id: Number(x.id), name: s.name, available: (await supplierBooks(c, v.supplierId)).util.avail };
    });
    return reply.code(201).send({ id: r.id, message: `${inr(v.amount)} funds sent to ${r.name} · available ${inr(r.available)}` });
  });

  // ── adjustments (decide): credit or debit with reason and approval reference ──
  const AdjB = z.object({ supplierId: z.number().int().positive(), dir: z.enum(['credit', 'debit']), amount: Amount, date: Day.optional(), reason: z.string().trim().max(500) });
  app.post('/adjustments', { preHandler: staffOnly(db, 'decide') }, async (req, reply) => {
    gone();
    const b = AdjB.safeParse(req.body);
    if (!b.success) fail(400, 'Enter the amount.');
    if (!b.data.reason) fail(400, 'Enter the reason and the approval reference.');
    const r = await tx(db, async c => {
      const s = await lockSupplier(c, b.data.supplierId);
      const x = (await c.query(`insert into adjustments (supplier_id, dir, amount, date, reason, by_staff_id, by_name) values ($1,$2,$3,$4,$5,$6,$7) returning id`,
        [b.data.supplierId, b.data.dir, b.data.amount, b.data.date ?? todayIST(), b.data.reason, req.principal!.id, req.principal!.name])).rows[0];
      return { id: Number(x.id), name: s.name, position: posText((await supplierBooks(c, b.data.supplierId)).settle.net) };
    });
    return reply.code(201).send({ id: r.id, message: `Adjustment saved · ${r.name}: ${r.position}` });
  });

  // ── repayments to Dodla: the supplier sends one (capped at what it owes),
  //    Dodla (pay) approves or rejects (a note is required to reject) ──
  const SrepB = z.object({ amount: Amount, date: Day.optional(), mode: z.string().trim().min(1).max(40).default('UPI'), utr: z.string().trim().toUpperCase().max(40).optional().transform(v => v || null) });
  app.post('/dodla-repayments', { preHandler: signedIn }, async (req, reply) => {
    gone();
    const sid = mySupplierId(req);
    const b = SrepB.safeParse(req.body);
    if (!b.success) fail(400, 'Enter the amount.');
    const id = await tx(db, async c => {
      const s = await lockActiveSupplier(c, sid);
      const owed = Math.max(0, -(await supplierBooks(c, sid)).settle.net);
      if (owed < 1) fail(409, 'Nothing is owed to Dodla right now.');
      if (b.data.amount > owed + 0.5) fail(409, 'You owe Dodla only {a}.', { a: inr(owed) });
      const by = enteredBy(req, s);
      const x = (await c.query(`insert into supplier_repayments (supplier_id, date, amount, mode, utr, by_name) values ($1,$2,$3,$4,$5,$6) returning id`,
        [sid, b.data.date ?? todayIST(), b.data.amount, b.data.mode, b.data.utr, by])).rows[0];
      await c.query(`insert into supplier_repayment_history (repayment_id, status, by_name) values ($1, 'Submitted', $2)`, [x.id, by]);
      return Number(x.id);
    });
    return reply.code(201).send({ id, message: { code: '{a} repayment sent to Dodla for approval', params: { a: inr(b.data.amount) } } });
  });

  app.get('/dodla-repayments', { preHandler: staffOnly(db) }, async req => {
    const st = z.object({ status: z.enum(['Submitted', 'Approved', 'Rejected']).optional() }).parse(req.query).status;
    const rows = (await db.query(
      `select r.id, r.date, r.amount, r.mode, r.utr, r.status, r.note, r.by_name as "by", r.created_at as "at", s.id as "supplierId", s.name as supplier
         from supplier_repayments r join suppliers s on s.id = r.supplier_id where ($1::text is null or r.status = $1) order by r.status = 'Submitted' desc, r.date desc`, [st ?? null])).rows;
    return rows.map(r => ({ ...r, id: Number(r.id), supplierId: Number(r.supplierId) }));
  });

  app.post('/dodla-repayments/:id/review', { preHandler: staffOnly(db, 'pay') }, async req => {
    gone();
    const { id } = Id.parse(req.params);
    const b = z.object({ decision: z.enum(['Approved', 'Rejected']), note: z.string().trim().max(1000).default('') }).safeParse(req.body);
    if (!b.success) fail(400, 'Choose a decision.');
    return tx(db, async c => {
      const r = (await c.query('select * from supplier_repayments where id = $1', [id])).rows[0] ?? fail(404, 'Repayment not found.');
      await lockSupplier(c, Number(r.supplier_id));
      if (r.status !== 'Submitted') fail(409, 'This repayment has already been decided.');
      if (b.data.decision === 'Rejected' && !b.data.note) fail(400, 'Add a note so the master supplier knows why.');
      await c.query('update supplier_repayments set status = $2, note = $3 where id = $1', [id, b.data.decision, b.data.note]);
      await c.query(`insert into supplier_repayment_history (repayment_id, status, by_name, note) values ($1,$2,$3,$4)`, [id, b.data.decision, req.principal!.name, b.data.note]);
      const net = (await supplierBooks(c, Number(r.supplier_id))).settle.net;
      return { id, status: b.data.decision, position: posText(net) };
    });
  });
}
