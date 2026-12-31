// Edit and delete for farmer advances, repayments and purchases (client
// request, 31 Dec 2026): balances follow, the limits hold, and the audit
// trail keeps every deleted record with who removed it and why.
import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { call, form, PW, signIn, setup, staff, type Ctx } from './helpers.js';

let ctx: Ctx, mgmt: string, accts: string;
let A: { id: number; token: string }, B: { id: number; token: string }, sub: string;
let fid = 0, n = 0;
const ok = (r: { statusCode: number; body: string }, code = 200) => { assert.equal(r.statusCode, code, r.body); return JSON.parse(r.body); };
const no = (r: { statusCode: number; body: string }, code: number, msg: RegExp) => { assert.equal(r.statusCode, code, r.body); assert.match(JSON.parse(r.body).error, msg); };
const post = (url: string, body: object, tok = A.token) => call(ctx, 'POST', url, tok, body);
const del = (kind: string, id: number, why = 'Entered twice', tok = A.token) => post(`/${kind}s/${id}/delete`, { why }, tok);
const page = async () => ok(await call(ctx, 'GET', `/farmers/${fid}`, A.token));
const avail = async () => ok(await call(ctx, 'GET', '/me/books', A.token)).fundsInHand.available;
const advance = async (amount: number) => ok(await post(`/farmers/${fid}/pay`, { amount, mode: 'UPI' }), 201).advance.id as number;
const repay = async (amount: number) => ok(await post(`/farmers/${fid}/repayments`, { amount, mode: 'Cash' }), 201).id as number;
const buy = async (value: number) => ok(await post(`/farmers/${fid}/purchases`, { lines: [{ materialId: mat, qty: 100, unit: 'kg', value }] }), 201).id as number;
let mat = '';

async function supplier(login: string, mobile: string) {
  const r = ok(await call(ctx, 'POST', '/suppliers', mgmt, form({ login, mobile, gstin: '', name: login + ' Traders' })), 201);
  return { id: r.id as number, token: await signIn(ctx, 'supplier', login) };
}

before(async () => {
  ctx = await setup();
  mgmt = await staff(ctx, 'm.mgmt', 'management'); accts = await staff(ctx, 'c.accts', 'accounts');
  A = await supplier('alpha.tc', '9000000201'); B = await supplier('beta.tc', '9000000202');
  ok(await post('/me/team', { name: 'Ravi', login: 'ravi.acc', password: PW }), 201);
  sub = await signIn(ctx, 'supplier', 'ravi.acc');
  mat = (await ctx.db.query('select id from materials where active limit 1')).rows[0].id;
});
after(async () => { await ctx.app.close(); await ctx.db.end(); });

// a new farmer and exactly 1,00,000 more of Dodla funds for each test
let base = 0;
beforeEach(async () => {
  n++;
  ok(await call(ctx, 'POST', '/funds', accts, { supplierId: A.id, amount: 100000, utr: 'UTR' + n }), 201);
  fid = ok(await post('/farmers', { mobile: '98000000' + String(10 + n), name: 'Farmer ' + n, village: 'V', state: 'Tamil Nadu', city: 'Erode' }), 201).id;
  base = await avail();
});

describe('delete', () => {
  test('an advance: the balance and the Dodla funds go back', async () => {
    const keep = await advance(10000), id = await advance(20000);
    assert.equal(await avail(), base - 30000);
    const r = ok(await del('advance', id));
    assert.equal(r.statement.outstanding, 10000); assert.equal(r.fundsInHand, base - 10000);
    assert.equal(r.message.code, 'Advance of {a} deleted');
    assert.deepEqual((await page()).advances.map((a: any) => a.id), [keep]);
    no(await del('advance', id), 404, /not found/);
  });

  test('an advance already repaid: the repayment has to go first', async () => {
    const a = await advance(20000), rep = await repay(5000);
    no(await del('advance', a), 409, /already repaid this advance/);
    assert.equal((await page()).statement.outstanding, 15000);          // nothing was removed
    ok(await del('repayment', rep));
    assert.equal(ok(await del('advance', a)).statement.outstanding, 0);
  });

  test('still refused when a later purchase hides the repayment', async () => {
    const a = await advance(20000); await repay(5000); await buy(30000);
    no(await del('advance', a), 409, /already repaid/);
  });

  test('an advance recovered by a purchase: the purchase becomes payable', async () => {
    const a = await advance(20000); await buy(20000);
    const s = ok(await del('advance', a)).statement;
    assert.equal(s.outstanding, 0); assert.equal(s.payable, 20000);
  });

  test('a repayment: the farmer owes it again and it leaves the Dodla funds', async () => {
    await advance(20000); const rep = await repay(8000);
    const r = ok(await del('repayment', rep));
    assert.equal(r.statement.outstanding, 20000); assert.equal(r.statement.repaid, 0); assert.equal(r.fundsInHand, base - 20000);
  });

  test('a repayment whose money has been used again is refused', async () => {
    await advance(base); const rep = await repay(8000); await advance(5000);
    no(await del('repayment', rep), 409, /already been used.*₹3,000/);
    no(await call(ctx, 'PATCH', `/repayments/${rep}`, A.token, { amount: 1000, why: 'typo' }), 409, /already been used/);
    ok(await call(ctx, 'PATCH', `/repayments/${rep}`, A.token, { amount: 5000, why: 'typo' }));
    assert.equal(await avail(), 0);
    ok(await call(ctx, 'POST', '/funds', accts, { supplierId: A.id, amount: 100000, utr: 'MORE' }), 201);
  });

  test('a purchase, with its lines', async () => {
    await advance(20000); const p = await buy(30000);
    const r = ok(await del('purchase', p));
    assert.equal(r.statement.outstanding, 20000); assert.equal(r.statement.payable, 0); assert.equal(r.statement.itemsSupplied, 0);
    assert.equal((await ctx.db.query('select 1 from purchase_lines where purchase_id = $1', [p])).rowCount, 0);
    assert.ok(!ok(await call(ctx, 'GET', '/purchases', A.token)).some((x: any) => x.id === p));
  });

  test('a purchase the farmer was paid for: what was paid is owed back', async () => {
    const p = await buy(9000);
    ok(await post(`/farmers/${fid}/pay`, { amount: 9000, mode: 'Cash' }), 201);
    assert.equal(ok(await del('purchase', p)).statement.outstanding, 9000);
  });

  test('a reason is required; only the supplier\'s own team, and only while active', async () => {
    const a = await advance(1000);
    no(await del('advance', a, '  '), 400, /reason for deleting/);
    no(await del('advance', a, 'x', B.token), 404, /not found/);
    no(await del('advance', a, 'x', mgmt), 403, /Only master suppliers/);
    assert.equal((await post(`/advances/${a}/delete`, { why: 'x' }, '')).statusCode, 401);
    assert.equal((await post(`/payments/${a}/delete`, { why: 'x' })).statusCode, 404);   // payments: not asked for
    ok(await call(ctx, 'POST', `/suppliers/${A.id}/status`, mgmt, { status: 'Suspended', note: 'Check' }));
    no(await del('advance', a), 403, /active master suppliers/);
    ok(await call(ctx, 'POST', `/suppliers/${A.id}/status`, mgmt, { status: 'Active', note: 'Fine' }));
    ok(await del('advance', a));
  });

  test('the audit trail keeps the record, who deleted it and why', async () => {
    const p = await buy(12345);
    ok(await del('purchase', p, 'Wrong farmer', sub));
    const x = ok(await call(ctx, 'GET', '/audit?entity=purchases', mgmt)).items[0];
    assert.equal(x.action, 'delete'); assert.equal(x.actor.login, 'ravi.acc'); assert.equal(x.supplierId, A.id);
    assert.equal(x.summary, `₹12,345 · Farmer ${n} · Reason: Wrong farmer`);
    assert.equal(x.changes.value, 12345); assert.equal(x.changes.lines.length, 1); assert.equal(x.changes.created_by_login, 'alpha.tc');
    // the note belongs to that delete alone
    const a = await advance(500);
    for (let i = 0; i < 12; i++) await ctx.db.query('select 1');
    await ctx.db.query('delete from farmer_advances where id = $1', [a]);
    const y = ok(await call(ctx, 'GET', '/audit?entity=farmer_advances', mgmt)).items[0];
    assert.equal(y.action, 'delete'); assert.equal(y.changes.reason, undefined);
  });
});

describe('edit a repayment', () => {
  const edit = (id: number, body: object, tok = A.token) => call(ctx, 'PATCH', `/repayments/${id}`, tok, body);

  test('amount, date and mode change, with the reason logged', async () => {
    await advance(20000); const rep = await repay(5000);
    const r = ok(await edit(rep, { amount: 6000, date: '2026-12-01', mode: 'UPI', why: 'Typed wrong' }));
    assert.equal(r.statement.outstanding, 14000); assert.equal(await avail(), base - 14000);
    const x = (await page()).repayments[0];
    assert.equal(x.amount, 6000); assert.equal(x.date, '2026-12-01'); assert.equal(x.mode, 'UPI');
    assert.equal(x.edits.length, 1); assert.equal(x.edits[0].note, 'Typed wrong'); assert.equal(x.edits[0].fromAmount, 5000);
    assert.equal(ok(await call(ctx, 'GET', `/activity/farmer_repayment/${rep}`, mgmt)).edits.length, 1);
  });

  test('never more than the farmer owes; a reason and a real change are needed', async () => {
    await advance(20000); const rep = await repay(5000);
    no(await edit(rep, { amount: 20001, why: 'x' }), 409, /at most ₹20,000/);
    no(await edit(rep, { amount: 4000, why: '' }), 400, /reason/);
    no(await edit(rep, { amount: 5000, why: 'x' }), 400, /Nothing has changed/);
    no(await edit(rep, { amount: 4000, why: 'x' }, B.token), 404, /not found/);
    assert.equal(ok(await edit(rep, { amount: 20000, why: 'Paid in full' })).statement.outstanding, 0);
  });
});
