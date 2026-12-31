// A master supplier's farmers and the farmer ledger: Pay farmer (with the
// automatic split), Buy from farmer, Repayment, and corrections. Rules and
// wording follow the web app (src/e_events.js sFarmer, sPay, sSup, sRep,
// sAdvEd) so the Tamil translations there apply unchanged.
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { tx, type Db, type Tx } from '../db.js';
import { enteredBy, requireAuth } from '../auth.js';
import { fail, inr, round2, round3, todayIST } from '../http.js';
import { mobile10 } from '../validate.js';
import { farmerFor, farmerLedger, farmerRoll, lockActiveSupplier, mySupplierId, supplierBooks } from '../money/books.js';
import { toKg, UNITS } from '../money/ledger.js';

export const FARMER_MODES = ['Cash', 'UPI', 'Others'] as const;
// older records may carry other modes; an edit may keep them
const ANY_MODE = z.string().trim().min(1).max(40);
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d => !Number.isNaN(Date.parse(d)), 'Choose a valid date.');
const Amount = z.number().positive().max(1e10).transform(round2);
const Id = z.object({ id: z.coerce.number().int().positive() });
const opt = z.string().trim().max(500).optional().transform(v => v || null);

export const Lines = z.array(z.object({
  materialId: z.string().min(1).max(40),
  qty: z.number().positive().max(1e9),
  unit: z.enum(UNITS),
  rate: z.number().min(0).max(1e9).default(0),
  value: z.number().positive().max(1e10),
})).min(1, 'Enter the quantity.').max(20);

// Checks the materials and works out kg per line (web app readLines/toKg).
export async function linesWithKg(q: Tx, lines: z.infer<typeof Lines>, allowInactive: Set<string> = new Set()) {
  const mats = new Map((await q.query('select id, active from materials').then(r => r.rows)).map(m => [m.id, m.active]));
  return lines.map(l => {
    if (!mats.has(l.materialId)) fail(400, 'Choose the material.');
    if (!mats.get(l.materialId) && !allowInactive.has(l.materialId)) fail(400, 'This material is no longer in use. Choose another.');
    return { ...l, qty: round3(l.qty), kg: round3(toKg(l.qty, l.unit)), rate: round2(l.rate), value: round2(l.value) };
  });
}

const farmerView = (f: Record<string, any>) => ({
  id: Number(f.id), supplierId: Number(f.supplier_id), code: f.code, name: f.name, mobile: f.mobile, village: f.village,
  city: f.city, state: f.state, active: f.active, joinedAt: f.created_at,
  bank: { name: f.bank_name, acctLast4: f.bank_acct_last4, ifsc: f.bank_ifsc, holder: f.bank_holder },
});

const statementView = (l: Awaited<ReturnType<typeof farmerLedger>>) => ({
  advanceGiven: l.adv, repaid: l.repaid, itemsSupplied: l.supVal, kgSupplied: l.supKg, recovered: l.recovered,
  paidToFarmer: l.extraPaid, outstanding: l.outstanding, payable: l.payable,
});

export function farmerRoutes(app: FastifyInstance, db: Db) {
  const signedIn = requireAuth(db);

  // ── list: a supplier's own farmers; staff pass ?supplierId= ──
  app.get('/farmers', { preHandler: signedIn }, async req => {
    const p = req.principal!;
    const sid = p.kind === 'supplier' ? p.id : z.coerce.number().int().positive().parse((req.query as { supplierId?: string }).supplierId);
    const rows = (await db.query('select * from farmers where supplier_id = $1 order by name', [sid])).rows;
    const led = await farmerRoll(db, sid);
    return rows.map(f => { const l = led(Number(f.id)); return { ...farmerView(f), outstanding: l.outstanding, payable: l.payable, kgSupplied: l.supKg }; });
  });

  // ── every purchase from the supplier's farmers, with lines (web app sBuys:
  //    "Items bought from farmers"); staff pass ?supplierId= ──
  app.get('/purchases', { preHandler: signedIn }, async req => {
    const p = req.principal!;
    // staff may leave out supplierId to see every supplier's purchases (9 Dec 2026: Dodla tracks procurement from farmers)
    const sid = p.kind === 'supplier' ? p.id : z.coerce.number().int().positive().optional().parse((req.query as { supplierId?: string }).supplierId) ?? null;
    const [pur, lines] = await Promise.all([
      db.query(`select p.id, p.date, p.value, p.kg, p.remarks, p.scanned, f.id as "farmerId", f.name as farmer, f.code as "farmerCode", s.id as "supplierId", s.name as supplier
                  from purchases p join farmers f on f.id = p.farmer_id join suppliers s on s.id = p.supplier_id where ($1::bigint is null or p.supplier_id = $1) order by p.date desc, p.created_at desc`, [sid]).then(r => r.rows),
      db.query(`select l.purchase_id, l.material_id as "materialId", m.en as material, l.qty, l.unit, l.kg, l.rate, l.value
                  from purchase_lines l join purchases p on p.id = l.purchase_id join materials m on m.id = l.material_id where ($1::bigint is null or p.supplier_id = $1) order by l.id`, [sid]).then(r => r.rows),
    ]);
    const by = new Map<string, any[]>();
    for (const { purchase_id, ...l } of lines) { const k = String(purchase_id); if (!by.has(k)) by.set(k, []); by.get(k)!.push(l); }
    return pur.map(r => ({ ...r, id: Number(r.id), farmerId: Number(r.farmerId), supplierId: Number(r.supplierId), lines: by.get(String(r.id)) ?? [] }));
  });

  // ── Mark inactive / Reactivate (web app fActive). Past records are kept;
  //    an inactive farmer drops out of the pickers for new entries. ──
  app.post('/farmers/:id/active', { preHandler: signedIn }, async (req, reply) => {
    const sid = mySupplierId(req), { id } = Id.parse(req.params);
    const b = z.object({ active: z.boolean() }).safeParse(req.body);
    if (!b.success) fail(400, 'Choose active or inactive.');
    const f = await tx(db, async c => {
      await lockActiveSupplier(c, sid);
      const f = (await c.query('update farmers set active = $1 where id = $2 and supplier_id = $3 returning name', [b.data.active, id, sid])).rows[0];
      if (!f) fail(404, 'Farmer not found.');
      return f;
    });
    return reply.send({ active: b.data.active, message: { code: b.data.active ? '{f} reactivated' : '{f} marked inactive. Past records are unchanged.', params: { f: f.name } } });
  });

  // ── add a farmer (web app sFarmer, 1 Dec rules: mobile is the ID) ──
  const NewFarmer = z.object({
    mobile: z.string(), name: z.string().transform(s => s.replace(/\s+/g, ' ').trim()),
    village: z.string().trim(), state: z.string().trim(), city: z.string().trim(),
    bankName: opt, bankAccount: z.string().optional().transform(v => (v ? v.replace(/\s/g, '') : null)),
    bankIfsc: z.string().trim().toUpperCase().optional().transform(v => v || null), bankHolder: opt,
  });
  app.post('/farmers', { preHandler: signedIn }, async (req, reply) => {
    const sid = mySupplierId(req);
    const b = NewFarmer.safeParse(req.body);
    if (!b.success) fail(400, 'Please check the form.');
    const v = b.data, m = mobile10(v.mobile);
    if (!m) fail(400, 'Enter a valid 10-digit mobile number.');
    if (v.bankAccount && !/^\d{6,18}$/.test(v.bankAccount)) fail(400, 'The account number should be 6 to 18 digits.');
    const f = await tx(db, async c => {
      const s = await lockActiveSupplier(c, sid);
      const dup = (await c.query('select supplier_id, name, code from farmers where mobile = $1', [m])).rows[0];
      if (dup) {
        if (Number(dup.supplier_id) === sid) fail(409, 'This mobile number is already registered as {f} ({c}).', { f: dup.name, c: dup.code });
        fail(409, 'This mobile number is already registered with another master supplier. Please contact Dodla.');
      }
      if (!v.name) fail(400, 'Enter the farmer’s name.');
      if (!v.village) fail(400, 'Enter the village.');
      if (!v.state) fail(400, 'Choose the state.');
      if (!v.city) fail(400, 'Choose the city.');
      return (await c.query(
        `insert into farmers (supplier_id, code, name, mobile, village, city, state, bank_name, bank_acct_last4, bank_ifsc, bank_holder, by_name)
         values ($1, 'FM-' || nextval('farmer_code_seq'), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning *`,
        [sid, v.name, m, v.village, v.city, v.state, v.bankName, v.bankAccount?.slice(-4) ?? null, v.bankIfsc, v.bankHolder ?? v.name, enteredBy(req, s)])).rows[0];
    });
    return reply.code(201).send({ ...farmerView(f), message: { code: '{f} registered as {c}', params: { f: f.name, c: f.code } } });
  });

  // ── a farmer's page: statement and every entry (with corrections) ──
  app.get('/farmers/:id', { preHandler: signedIn }, async req => {
    const { id } = Id.parse(req.params);
    const f = await farmerFor(db, req, id);
    const q = (sql: string) => db.query(sql, [id]).then(r => r.rows);
    const [adv, pay, rep, pur, lines, edits] = await Promise.all([
      q('select id, date, amount, mode, purpose, remarks, by_name as "by", created_at as "at" from farmer_advances where farmer_id = $1 order by date desc, created_at desc'),
      q('select id, date, amount, mode, remarks, by_name as "by", created_at as "at" from farmer_payments where farmer_id = $1 order by date desc, created_at desc'),
      q('select id, date, amount, mode, remarks, by_name as "by", created_at as "at" from farmer_repayments where farmer_id = $1 order by date desc, created_at desc'),
      q('select id, date, value, kg, remarks, scanned, by_name as "by", created_at as "at", edited_by as "editedBy", edited_at as "editedAt" from purchases where farmer_id = $1 order by date desc, created_at desc'),
      q(`select l.purchase_id, l.material_id as "materialId", m.en as material, l.qty, l.unit, l.kg, l.rate, l.value
           from purchase_lines l join purchases p on p.id = l.purchase_id join materials m on m.id = l.material_id where p.farmer_id = $1 order by l.id`),
      q(`select e.entry_kind, e.entry_id, e.by_name as "by", e.at, e.from_amount as "fromAmount", e.to_amount as "toAmount", e.from_date as "fromDate", e.to_date as "toDate", e.from_mode as "fromMode", e.to_mode as "toMode", e.note
           from entry_edits e where (e.entry_kind = 'advance' and e.entry_id in (select id from farmer_advances where farmer_id = $1))
              or (e.entry_kind = 'payment' and e.entry_id in (select id from farmer_payments where farmer_id = $1))
              or (e.entry_kind = 'repayment' and e.entry_id in (select id from farmer_repayments where farmer_id = $1)) order by e.at`),
    ]);
    const editsOf = (kind: string, eid: string) => edits.filter(e => e.entry_kind === kind && String(e.entry_id) === String(eid)).map(({ entry_kind, entry_id, ...e }) => e);
    const num = (r: any) => ({ ...r, id: Number(r.id) });
    return {
      farmer: farmerView(f),
      statement: statementView(await farmerLedger(db, id)),
      advances: adv.map(a => ({ ...num(a), edits: editsOf('advance', a.id) })),
      payments: pay.map(a => ({ ...num(a), edits: editsOf('payment', a.id) })),
      repayments: rep.map(a => ({ ...num(a), edits: editsOf('repayment', a.id) })),
      purchases: pur.map(p => ({ ...num(p), lines: lines.filter(l => String(l.purchase_id) === String(p.id)).map(({ purchase_id, ...l }) => l) })),
    };
  });

  // ── Pay farmer: first clears what the farmer is owed for supply; the rest
  //    becomes an advance, which only Dodla funds in hand may cover ──
  const Pay = z.object({ amount: Amount, date: Day.optional(), mode: z.enum(FARMER_MODES), purpose: opt, remarks: opt });
  app.post('/farmers/:id/pay', { preHandler: signedIn }, async (req, reply) => {
    const sid = mySupplierId(req), { id } = Id.parse(req.params);
    const b = Pay.safeParse(req.body);
    if (!b.success) fail(400, 'Enter the amount.');
    const { amount, mode, purpose, remarks } = b.data, date = b.data.date ?? todayIST();
    const r = await tx(db, async c => {
      const s = await lockActiveSupplier(c, sid);
      const f = await farmerFor(c, req, id);
      const owed = (await farmerLedger(c, id)).payable;
      const sup = round2(Math.min(owed, amount)), adv = round2(amount - sup);
      const fundsIn = Math.max(0, (await supplierBooks(c, sid)).util.avail);
      if (adv > fundsIn + 0.5) {
        if (fundsIn < 1) fail(409, 'No Dodla funds are with you, so you cannot give an advance. Ask Dodla to send funds first.');
        fail(409, 'Only {a} of Dodla funds is with you. The advance part cannot be more than that.', { a: inr(fundsIn) });
      }
      const by = enteredBy(req, s);
      // the payment is written first so it sorts before the advance on the same date
      const payment = sup ? (await c.query(`insert into farmer_payments (supplier_id, farmer_id, date, amount, mode, remarks, by_name) values ($1,$2,$3,$4,$5,$6,$7) returning id, amount`,
        [sid, id, date, sup, mode, remarks, by])).rows[0] : null;
      const advance = adv ? (await c.query(`insert into farmer_advances (supplier_id, farmer_id, date, amount, mode, purpose, remarks, by_name) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id, amount`,
        [sid, id, date, adv, mode, purpose ?? 'Other', remarks, by])).rows[0] : null;
      return { f, payment, advance, statement: statementView(await farmerLedger(c, id)), fundsInHand: (await supplierBooks(c, sid)).util.avail };
    });
    return reply.code(201).send({
      againstSupply: r.payment ? { id: Number(r.payment.id), amount: r.payment.amount } : null,
      advance: r.advance ? { id: Number(r.advance.id), amount: r.advance.amount } : null,
      statement: r.statement, fundsInHand: r.fundsInHand,
      message: { code: '{a} paid to {f}', params: { a: inr(amount), f: r.f.name } },
    });
  });

  // ── Buy from farmer (multi-material lines) ──
  const Purchase = z.object({ date: Day.optional(), lines: Lines, remarks: opt, scanned: z.boolean().default(false) });
  app.post('/farmers/:id/purchases', { preHandler: signedIn }, async (req, reply) => {
    const sid = mySupplierId(req), { id } = Id.parse(req.params);
    const b = Purchase.safeParse(req.body);
    if (!b.success) fail(400, b.error.issues.some(i => i.path.includes('value')) ? 'Enter the purchase value.' : 'Enter the quantity.');
    const r = await tx(db, async c => {
      const s = await lockActiveSupplier(c, sid);
      const f = await farmerFor(c, req, id);
      const lines = await linesWithKg(c, b.data.lines);
      const value = round2(lines.reduce((a, l) => a + l.value, 0)), kg = round3(lines.reduce((a, l) => a + l.kg, 0));
      const before = await farmerLedger(c, id), bal = before.outstanding - before.payable, recovered = Math.min(value, Math.max(bal, 0));
      const p = (await c.query(`insert into purchases (supplier_id, farmer_id, date, value, kg, remarks, by_name, scanned) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
        [sid, id, b.data.date ?? todayIST(), value, kg, b.data.remarks, enteredBy(req, s), b.data.scanned])).rows[0];
      for (const l of lines) await c.query(`insert into purchase_lines (purchase_id, material_id, qty, unit, kg, rate, value) values ($1,$2,$3,$4,$5,$6,$7)`, [p.id, l.materialId, l.qty, l.unit, l.kg, l.rate, l.value]);
      return { id: Number(p.id), f, value, kg, recovered: round2(recovered), statement: statementView(await farmerLedger(c, id)) };
    });
    return reply.code(201).send({ id: r.id, value: r.value, kg: r.kg, recovered: r.recovered, payableFromThis: round2(r.value - r.recovered), statement: r.statement });
  });

  // ── edit a purchase (supplier, 1 Dec): updated in place, stamped, ledger recomputed ──
  app.patch('/purchases/:id', { preHandler: signedIn }, async req => {
    const sid = mySupplierId(req), { id } = Id.parse(req.params);
    const b = Purchase.extend({ farmerId: z.number().int().positive().optional() }).safeParse(req.body);
    if (!b.success) fail(400, b.error.issues.some(i => i.path.includes('value')) ? 'Enter the purchase value.' : 'Enter the quantity.');
    return tx(db, async c => {
      const s = await lockActiveSupplier(c, sid);
      const p = (await c.query('select * from purchases where id = $1 and supplier_id = $2 for update', [id, sid])).rows[0];
      if (!p) fail(404, 'Purchase not found.');
      const farmerId = b.data.farmerId ?? Number(p.farmer_id);
      await farmerFor(c, req, farmerId);
      const used = new Set((await c.query('select material_id from purchase_lines where purchase_id = $1', [id])).rows.map(r => r.material_id));
      const lines = await linesWithKg(c, b.data.lines, used);
      const value = round2(lines.reduce((a, l) => a + l.value, 0)), kg = round3(lines.reduce((a, l) => a + l.kg, 0));
      await c.query(`update purchases set farmer_id = $2, date = $3, value = $4, kg = $5, remarks = $6, edited_by = $7, edited_at = clock_timestamp() where id = $1`,
        [id, farmerId, b.data.date ?? p.date, value, kg, b.data.remarks, enteredBy(req, s)]);
      await c.query('delete from purchase_lines where purchase_id = $1', [id]);
      for (const l of lines) await c.query(`insert into purchase_lines (purchase_id, material_id, qty, unit, kg, rate, value) values ($1,$2,$3,$4,$5,$6,$7)`, [id, l.materialId, l.qty, l.unit, l.kg, l.rate, l.value]);
      return { id, value, kg, statement: statementView(await farmerLedger(c, farmerId)) };
    });
  });

  // ── Repayment by a farmer: cannot exceed the advance outstanding ──
  const Rep = z.object({ amount: Amount, date: Day.optional(), mode: z.enum(FARMER_MODES), remarks: opt });
  app.post('/farmers/:id/repayments', { preHandler: signedIn }, async (req, reply) => {
    const sid = mySupplierId(req), { id } = Id.parse(req.params);
    const b = Rep.safeParse(req.body);
    if (!b.success) fail(400, 'Enter the amount.');
    const r = await tx(db, async c => {
      const s = await lockActiveSupplier(c, sid);
      const f = await farmerFor(c, req, id);
      const o = (await farmerLedger(c, id)).outstanding;
      if (b.data.amount > o + 0.5) {
        if (o) fail(409, 'The farmer owes only {a}.', { a: inr(o) });
        fail(409, 'This farmer has no advance outstanding.');
      }
      const x = (await c.query(`insert into farmer_repayments (supplier_id, farmer_id, date, amount, mode, remarks, by_name) values ($1,$2,$3,$4,$5,$6,$7) returning id`,
        [sid, id, b.data.date ?? todayIST(), b.data.amount, b.data.mode, b.data.remarks, enteredBy(req, s)])).rows[0];
      return { id: Number(x.id), f, statement: statementView(await farmerLedger(c, id)) };
    });
    return reply.code(201).send({ id: r.id, statement: r.statement, message: { code: '{a} repaid by {f}', params: { a: inr(b.data.amount), f: r.f.name } } });
  });

  // ── correct an advance, a payment (1 Dec) or a repayment (31 Dec): reason
  //    required, logged; raising is capped (advance: Dodla funds in hand; payment:
  //    still owed for supply; repayment: advance outstanding). Lowering a repayment
  //    takes money out of the Dodla funds in hand, so those must cover it. ──
  const Edit = z.object({ amount: Amount, date: Day.optional(), mode: ANY_MODE.optional(), why: z.string().trim().max(500) });
  const TABLES = { advance: 'farmer_advances', payment: 'farmer_payments', repayment: 'farmer_repayments' } as const;
  const UPDATED = { advance: 'Advance updated: {a} → {b}', payment: 'Payment updated: {a} → {b}', repayment: 'Repayment updated: {a} → {b}' } as const;
  for (const kind of ['advance', 'payment', 'repayment'] as const) {
    const table = TABLES[kind];
    app.patch(`/${kind}s/:id`, { preHandler: signedIn }, async req => {
      const sid = mySupplierId(req), { id } = Id.parse(req.params);
      const b = Edit.safeParse(req.body);
      if (!b.success) fail(400, 'Enter the amount.');
      return tx(db, async c => {
        const s = await lockActiveSupplier(c, sid);
        const x = (await c.query(`select * from ${table} where id = $1 and supplier_id = $2 for update`, [id, sid])).rows[0];
        if (!x) fail(404, 'Entry not found.');
        const amount = b.data.amount, date = b.data.date ?? x.date, mode = b.data.mode ?? x.mode;
        if (!b.data.why) fail(400, 'Write the reason for the change.');
        if (amount === x.amount && date === x.date && mode === x.mode) fail(400, 'Nothing has changed.');
        const more = amount - x.amount;
        if (kind === 'payment') {
          const owed = (await farmerLedger(c, Number(x.farmer_id))).payable;
          if (more > owed + 0.5) {
            if (owed < 1) fail(409, 'Nothing more is owed to this farmer for items supplied. Record any extra through Pay farmer as an advance.');
            fail(409, 'Only {a} more is owed to this farmer for items supplied.', { a: inr(owed) });
          }
        } else if (kind === 'repayment') {
          const o = (await farmerLedger(c, Number(x.farmer_id))).outstanding;
          if (more > 0 && more > o + 0.5) fail(409, 'The farmer owes only {a}, so this repayment can be at most {b}.', { a: inr(o), b: inr(x.amount + o) });
          if (more < 0) await fundsCover(c, sid, -more);
        } else {
          const fundsIn = Math.max(0, (await supplierBooks(c, sid)).util.avail);
          if (more > fundsIn + 0.5) {
            if (fundsIn < 1) fail(409, 'No Dodla funds are with you, so you cannot give an advance. Ask Dodla to send funds first.');
            fail(409, 'Only {a} of Dodla funds is with you. The advance part cannot be more than that.', { a: inr(fundsIn) });
          }
        }
        await c.query(`insert into entry_edits (entry_kind, entry_id, by_name, from_amount, to_amount, from_date, to_date, from_mode, to_mode, note) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [kind, id, enteredBy(req, s), x.amount, amount, x.date, date, x.mode, mode, b.data.why]);
        await c.query(`update ${table} set amount = $2, date = $3, mode = $4 where id = $1`, [id, amount, date, mode]);
        return {
          id, amount, date, mode, statement: statementView(await farmerLedger(c, Number(x.farmer_id))),
          message: { code: UPDATED[kind], params: { a: inr(x.amount), b: inr(amount) } },
        };
      });
    });
  }

  // ── delete an advance, a repayment or a purchase entered by mistake (31 Dec):
  //    reason required. The record leaves the books and every balance is worked
  //    out again; the audit trail keeps the whole record, who deleted it and why.
  //    Refused only where the books would no longer add up:
  //    * an advance the farmer has repaid: the repayment has to go first;
  //    * a repayment whose money has since been used from the Dodla funds. ──
  const Why = z.object({ why: z.string().trim().min(1).max(500) });
  const DELETED = { advance: 'Advance of {a} deleted', repayment: 'Repayment of {a} deleted', purchase: 'Purchase of {a} deleted' } as const;
  for (const kind of ['advance', 'repayment', 'purchase'] as const) {
    const table = kind === 'purchase' ? 'purchases' : TABLES[kind];
    app.post(`/${kind}s/:id/delete`, { preHandler: signedIn }, async req => {
      const sid = mySupplierId(req), { id } = Id.parse(req.params);
      const b = Why.safeParse(req.body);
      if (!b.success) fail(400, 'Write the reason for deleting.');
      return tx(db, async c => {
        await lockActiveSupplier(c, sid);
        const x = (await c.query(`select x.*, f.name as farmer_name from ${table} x join farmers f on f.id = x.farmer_id where x.id = $1 and x.supplier_id = $2`, [id, sid])).rows[0];
        if (!x) fail(404, 'Entry not found.');
        const fid = Number(x.farmer_id), amount = kind === 'purchase' ? x.value : x.amount;
        if (kind === 'repayment') await fundsCover(c, sid, amount);
        const before = kind === 'advance' ? overRepaid(await farmerLedger(c, fid)) : 0;
        const lines = kind === 'purchase' ? (await c.query('select m.en as material, l.qty, l.unit, l.kg, l.rate, l.value from purchase_lines l join materials m on m.id = l.material_id where l.purchase_id = $1 order by l.id', [id])).rows : undefined;
        // kept with the deleted record by the audit trigger (migration 007), for this transaction only
        await c.query(`select set_config('app.delete_note', $1, true)`, [JSON.stringify({ reason: b.data.why, farmer_name: x.farmer_name, lines })]);
        await c.query(`delete from ${table} where id = $1`, [id]);
        const after = await farmerLedger(c, fid);
        if (kind === 'advance' && overRepaid(after) > before + 0.5) fail(409, 'The farmer has already repaid this advance, fully or in part. Delete or correct the repayment first.');
        return { id, statement: statementView(after), fundsInHand: (await supplierBooks(c, sid)).util.avail, message: { code: DELETED[kind], params: { a: inr(amount) } } };
      });
    });
  }
}

// Taking back a repayment removes that money from the Dodla funds in hand:
// refused when it has already been used for advances or expenses.
async function fundsCover(c: Tx, sid: number, less: number) {
  const fundsIn = Math.max(0, (await supplierBooks(c, sid)).util.avail);
  if (less > fundsIn + 0.5) fail(409, 'This repayment has already been used from your Dodla funds. Only {a} is with you now.', { a: inr(fundsIn) });
}

// The most a farmer's repayments go beyond what was owed when they were made.
const overRepaid = (l: Awaited<ReturnType<typeof farmerLedger>>) =>
  Math.max(0, ...l.rows.filter(r => r.t === 'rep').map(r => Math.min(-r.bal, r.x.amount)));
