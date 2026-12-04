// The money flows end to end through the API, using the web app's worked
// examples (HANDOFF.md) as the expected figures.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { call, form, JPEG, multipart, PW, setup, signIn, staff, type Ctx } from './helpers.js';

let ctx: Ctx;
let admin: string, mgmt: string, accts: string;
let A: { id: number; token: string }, B: { id: number; token: string };

async function supplier(login: string, mobile: string) {
  const r = await call(ctx, 'POST', '/suppliers', mgmt, form({ login, mobile, gstin: '', name: login }));
  assert.equal(r.statusCode, 201, r.body);
  return { id: r.json().id as number, token: await signIn(ctx, 'supplier', login) };
}
const ok = (r: { statusCode: number; body: string }, code = 200) => { assert.equal(r.statusCode, code, r.body); return JSON.parse(r.body); };
const err = (r: { statusCode: number; body: string }, code: number) => { assert.equal(r.statusCode, code, r.body); return JSON.parse(r.body).error as string; };
const books = async (t = A.token) => ok(await call(ctx, 'GET', '/me/books', t));
const fund = (amount: number, kind = 'advance', sid = A.id, t = accts) => call(ctx, 'POST', '/funds', t, { supplierId: sid, kind, amount, utr: 'UTR' + amount, date: '2026-11-01' });
const addFarmer = async (name: string, mobile: string, t = A.token) => ok(await call(ctx, 'POST', '/farmers', t, { name, mobile, village: 'Armoor', state: 'Telangana', city: 'Nizamabad' }), 201);
const pay = (fid: number, amount: number, date = '2026-11-20', t = A.token) => call(ctx, 'POST', `/farmers/${fid}/pay`, t, { amount, mode: 'UPI', date });
const buy = (fid: number, value: number, date: string, t = A.token) => call(ctx, 'POST', `/farmers/${fid}/purchases`, t, { date, lines: [{ materialId: 'fresh', qty: 4, unit: 'MT', rate: value / 4000, value }] });
const statement = async (fid: number, t = A.token) => ok(await call(ctx, 'GET', `/farmers/${fid}`, t)).statement;

before(async () => {
  ctx = await setup();
  admin = await staff(ctx, 'a.admin', 'admin');
  mgmt = await staff(ctx, 'm.mgmt', 'management');
  accts = await staff(ctx, 'c.accts', 'accounts');
  A = await supplier('godavari.tc', '9000000101');
  B = await supplier('lakshmi.agro', '9000000102');
});
after(async () => { await ctx.app.close(); await ctx.db.end(); });

describe('farmers', () => {
  test('only an active supplier adds farmers; codes start at FM-2001', async () => {
    const p = ok(await call(ctx, 'POST', '/suppliers/register', undefined, form({ login: 'pending.one', mobile: '9000000199', gstin: '' })), 201);
    assert.match(err(await call(ctx, 'POST', '/farmers', p.token, { name: 'X', mobile: '9876500001', village: 'V', state: 'Tamil Nadu', city: 'Erode' }), 403), /Only approved, active master suppliers/);
    const f = await addFarmer('Ramesh Reddy', '98765 00001');
    assert.equal(f.code, 'FM-2001'); assert.equal(f.mobile, '9876500001');
    assert.deepEqual(f.message, { code: '{f} registered as {c}', params: { f: 'Ramesh Reddy', c: 'FM-2001' } });
  });
  test('the mobile number is the farmer’s ID, unique across suppliers', async () => {
    const own = await call(ctx, 'POST', '/farmers', A.token, { name: 'Dup', mobile: '+91 98765 00001', village: 'V', state: 'Telangana', city: 'C' });
    assert.equal(err(own, 409), 'This mobile number is already registered as Ramesh Reddy (FM-2001).');
    assert.deepEqual(JSON.parse(own.body).params, { f: 'Ramesh Reddy', c: 'FM-2001' });
    assert.match(err(await call(ctx, 'POST', '/farmers', B.token, { name: 'Dup', mobile: '9876500001', village: 'V', state: 'Telangana', city: 'C' }), 409), /another master supplier/);
  });
  test('a supplier sees only its own farmers; staff see any', async () => {
    const fid = (await call(ctx, 'GET', '/farmers', A.token)).json()[0].id;
    assert.equal((await call(ctx, 'GET', `/farmers/${fid}`, B.token)).statusCode, 404);
    assert.equal((await call(ctx, 'GET', `/farmers/${fid}`, accts)).statusCode, 200);
    assert.deepEqual((await call(ctx, 'GET', '/farmers', B.token)).json(), []);
    assert.equal((await call(ctx, 'GET', `/farmers?supplierId=${A.id}`, mgmt)).json().length, 1);
  });
});

describe('funds from Dodla', () => {
  test('Accounts and Admin send funds; Management cannot; a UTR is required', async () => {
    assert.equal((await fund(100, 'advance', A.id, mgmt)).statusCode, 403);
    assert.match(err(await call(ctx, 'POST', '/funds', accts, { supplierId: A.id, kind: 'advance', amount: 100, utr: '' }), 400), /Enter the UTR/);
    assert.match(err(await fund(1000, 'settlement'), 409), /owes this supplier nothing/);
  });
  test('a supplier cannot give an advance without Dodla funds', async () => {
    const fid = (await call(ctx, 'GET', '/farmers', A.token)).json()[0].id;
    assert.equal(err(await pay(fid, 5000), 409), 'No Dodla funds are with you, so you cannot give an advance. Ask Dodla to send funds first.');
  });
});

describe('the spec example: ₹1,00,000 advance, ₹1,20,000 supply (Ramesh Reddy)', () => {
  let fid: number;
  before(async () => { fid = (await call(ctx, 'GET', '/farmers', A.token)).json()[0].id; });

  test('advance limited to the Dodla funds in hand', async () => {
    ok(await fund(100000), 201);
    assert.equal(err(await pay(fid, 150000, '2026-06-01'), 409), 'Only ₹1,00,000 of Dodla funds is with you. The advance part cannot be more than that.');
    const r = ok(await pay(fid, 100000, '2026-06-01'), 201);
    assert.equal(r.againstSupply, null); assert.equal(r.advance.amount, 100000); assert.equal(r.fundsInHand, 0);
  });
  test('the supply recovers ₹1,00,000 and ₹20,000 becomes payable', async () => {
    const r = ok(await buy(fid, 120000, '2026-07-01'), 201);
    assert.equal(r.recovered, 100000); assert.equal(r.payableFromThis, 20000); assert.equal(r.kg, 4000);
    const s = await statement(fid);
    assert.equal(s.outstanding, 0); assert.equal(s.payable, 20000);
  });
  test('Pay farmer splits: owed ₹20,000, paid ₹30,000 → ₹20,000 against supply + ₹10,000 advance', async () => {
    ok(await fund(10000), 201);
    const before = (await books()).fundsInHand.available;
    const r = ok(await pay(fid, 30000, '2026-07-05'), 201);
    assert.equal(r.againstSupply.amount, 20000); assert.equal(r.advance.amount, 10000);
    assert.equal(r.statement.payable, 0); assert.equal(r.statement.outstanding, 10000);
    assert.equal((await books()).fundsInHand.available, before - 10000, 'only the advance part uses Dodla funds');
  });
  test('a part payment leaves the rest owed', async () => {
    const f2 = (await addFarmer('Lakshmi Devi', '9876500002')).id;
    ok(await buy(f2, 13530, '2026-07-02'), 201);
    const r = ok(await pay(f2, 10000, '2026-07-03'), 201);
    assert.equal(r.advance, null); assert.equal(r.statement.payable, 3530);
  });
});

describe('repayments by farmers', () => {
  test('cannot exceed what the farmer owes; returns cash to the supplier’s funds', async () => {
    const fid = (await call(ctx, 'GET', '/farmers', A.token)).json().find((f: any) => f.name === 'Ramesh Reddy').id;
    assert.equal(err(await call(ctx, 'POST', `/farmers/${fid}/repayments`, A.token, { amount: 15000, mode: 'Cash', date: '2026-07-10' }), 409), 'The farmer owes only ₹10,000.');
    const before = (await books()).fundsInHand.available;
    const r = ok(await call(ctx, 'POST', `/farmers/${fid}/repayments`, A.token, { amount: 4000, mode: 'Cash', date: '2026-07-10' }), 201);
    assert.equal(r.statement.outstanding, 6000);
    assert.equal((await books()).fundsInHand.available, before + 4000);
    const f2 = (await call(ctx, 'GET', '/farmers', A.token)).json().find((f: any) => f.name === 'Lakshmi Devi').id;
    assert.equal(err(await call(ctx, 'POST', `/farmers/${f2}/repayments`, A.token, { amount: 10, mode: 'Cash' }), 409), 'This farmer has no advance outstanding.');
  });
});

describe('corrections (1 Dec 2026)', () => {
  let fid: number, advId: number, payId: number;
  before(async () => {
    fid = (await call(ctx, 'GET', '/farmers', A.token)).json().find((f: any) => f.name === 'Ramesh Reddy').id;
    const d = ok(await call(ctx, 'GET', `/farmers/${fid}`, A.token));
    advId = d.advances.find((a: any) => a.amount === 100000).id;
    payId = d.payments[0].id;
  });
  test('a reason is required, and something must change', async () => {
    assert.equal(err(await call(ctx, 'PATCH', `/advances/${advId}`, A.token, { amount: 10000, why: '' }), 400), 'Write the reason for the change.');
    assert.equal(err(await call(ctx, 'PATCH', `/advances/${advId}`, A.token, { amount: 100000, why: 'x' }), 400), 'Nothing has changed.');
  });
  test('lowering an advance is always allowed and logged (₹1,00,000 → ₹10,000)', async () => {
    const r = ok(await call(ctx, 'PATCH', `/advances/${advId}`, A.token, { amount: 10000, why: 'Typed an extra zero' }));
    assert.deepEqual(r.message, { code: 'Advance updated: {a} → {b}', params: { a: '₹1,00,000', b: '₹10,000' } });
    const d = ok(await call(ctx, 'GET', `/farmers/${fid}`, mgmt));
    const e = d.advances.find((a: any) => a.id === advId).edits[0];
    assert.equal(e.fromAmount, 100000); assert.equal(e.toAmount, 10000); assert.equal(e.note, 'Typed an extra zero');
  });
  test('raising an advance is capped by the Dodla funds in hand', async () => {
    const avail = (await books()).fundsInHand.available;
    assert.match(err(await call(ctx, 'PATCH', `/advances/${advId}`, A.token, { amount: 10000 + avail + 100, why: 'raise' }), 409), /of Dodla funds is with you/);
  });
  test('raising a payment is capped by what is still owed for supply', async () => {
    const owed = (await statement(fid)).payable;
    const r = await call(ctx, 'PATCH', `/payments/${payId}`, A.token, { amount: 20000 + owed + 5000000, why: 'raise' });
    assert.match(err(r, 409), owed < 1 ? /Nothing more is owed/ : /more is owed to this farmer/);
  });
  test('another supplier cannot edit it', async () => {
    assert.equal((await call(ctx, 'PATCH', `/advances/${advId}`, B.token, { amount: 5000, why: 'x' })).statusCode, 404);
  });
});

describe('own expenses: two calculations', () => {
  test('reduce the Dodla funds in hand, never what is owed to Dodla', async () => {
    const b0 = await books();
    assert.equal(err(await call(ctx, 'POST', '/own-expenses', A.token, { categoryId: 'nope', amount: 500, mode: 'Cash' }), 400), 'Choose the category.');
    const r = ok(await call(ctx, 'POST', '/own-expenses', A.token, { categoryId: 'jcb', amount: 2000, mode: 'Cash', date: '2026-07-11' }), 201);
    assert.deepEqual(r.message, { code: '{c} {a} saved', params: { c: 'JCB', a: '₹2,000' } });
    const b1 = await books();
    assert.equal(b1.fundsInHand.available, b0.fundsInHand.available - 2000);
    assert.equal(b1.account.net, b0.account.net);
  });
});

describe('invoices and the account with Dodla', () => {
  let inv: number;
  test('a supplier submits; numbers are unique per supplier', async () => {
    const r = ok(await call(ctx, 'POST', '/invoices', A.token, { invNo: 'GTC/26-27/101', date: '2026-07-15', lines: [{ materialId: 'fresh', qty: 3.96, unit: 'MT', value: 125000 }] }), 201);
    inv = r.id; assert.equal(r.total, 125000); assert.equal(r.kg, 3960); assert.equal(r.status, 'Submitted');
    assert.equal(err(await call(ctx, 'POST', '/invoices', A.token, { invNo: 'gtc/26-27/101', lines: [{ materialId: 'fresh', qty: 1, unit: 'kg', value: 1 }] }), 409), 'You have already submitted invoice gtc/26-27/101.');
    ok(await call(ctx, 'POST', '/invoices', B.token, { invNo: 'GTC/26-27/101', lines: [{ materialId: 'fresh', qty: 1, unit: 'kg', value: 1 }] }), 201);
    assert.equal((await call(ctx, 'GET', `/invoices/${inv}`, B.token)).statusCode, 404);
  });
  test('asking for details needs a note; the supplier must reply', async () => {
    assert.equal(err(await call(ctx, 'POST', `/invoices/${inv}/review`, mgmt, { decision: 'Clarification needed' }), 400), 'Add a note so the master supplier knows what to fix.');
    ok(await call(ctx, 'POST', `/invoices/${inv}/review`, mgmt, { decision: 'Clarification needed', note: 'E-way bill copy is missing.' }));
    const body = { invNo: 'GTC/26-27/101', date: '2026-07-15', lines: [{ materialId: 'fresh', qty: 3.96, unit: 'MT', value: 125000 }] };
    assert.equal(err(await call(ctx, 'PATCH', `/invoices/${inv}`, A.token, body), 400), 'Write a reply for Dodla.');
    const r = ok(await call(ctx, 'PATCH', `/invoices/${inv}`, A.token, { ...body, remarks: 'Attached now' }));
    assert.equal(r.status, 'Submitted'); assert.equal(r.history.at(-1).note, 'Reply: Attached now');
  });
  test('Accounts cannot accept; a reduced acceptance needs a note', async () => {
    assert.equal((await call(ctx, 'POST', `/invoices/${inv}/review`, accts, { decision: 'Accepted', kg: 3960, value: 125000 })).statusCode, 403);
    assert.match(err(await call(ctx, 'POST', `/invoices/${inv}/review`, mgmt, { decision: 'Accepted', kg: 3840, value: 121250 }), 400), /Add a note explaining why/);
    assert.match(err(await call(ctx, 'POST', `/invoices/${inv}/review`, mgmt, { decision: 'Accepted', kg: 3960, value: 130000, note: 'x' }), 400), /cannot be more than the invoice/);
    const before = (await books()).account.net;
    const r = ok(await call(ctx, 'POST', `/invoices/${inv}/review`, mgmt, { decision: 'Accepted', kg: 3840, value: 121250, note: 'Moisture above 10% on arrival' }));
    assert.equal(r.status, 'Accepted'); assert.equal(r.acceptedValue, 121250);
    assert.equal((await books()).account.net, before + 121250, 'the accepted value, not the invoice total, counts');
    assert.equal(err(await call(ctx, 'POST', `/invoices/${inv}/review`, mgmt, { decision: 'Rejected', note: 'x' }), 409), 'This invoice has already been decided.');
  });
  test('an accepted invoice is locked for the supplier; Dodla may edit with a reason', async () => {
    const body = { invNo: 'GTC/26-27/101', lines: [{ materialId: 'fresh', qty: 3.96, unit: 'MT', value: 125000 }] };
    assert.match(err(await call(ctx, 'PATCH', `/invoices/${inv}`, A.token, body), 409), /already accepted/);
    assert.match(err(await call(ctx, 'PATCH', `/invoices/${inv}`, mgmt, body), 400), /Write the reason/);
    const r = ok(await call(ctx, 'PATCH', `/invoices/${inv}`, mgmt, { ...body, why: 'Typo in quantity', lines: [{ materialId: 'fresh', qty: 4, unit: 'MT', value: 126000 }] }));
    assert.equal(r.total, 126000); assert.equal(r.acceptedValue, 121250, 'a partial acceptance is kept');
    assert.equal(r.history.at(-1).note, 'Edited by Dodla: Typo in quantity · ₹1,25,000 → ₹1,26,000');
  });
});

describe('settlement and repayments to Dodla', () => {
  test('a settlement cannot exceed what Dodla owes', async () => {
    const net = (await books()).account.net;
    if (net > 0) {
      assert.match(err(await fund(net + 1000, 'settlement'), 409), /Dodla owes/);
      ok(await fund(net, 'settlement'), 201);
    }
    assert.ok(Math.abs((await books()).account.net) < 1 || (await books()).account.net < 0);
  });
  test('the supplier repays what it owes; Dodla approves', async () => {
    ok(await fund(50000), 201);                                  // now owes Dodla
    const owed = -(await books()).account.net;
    assert.ok(owed >= 50000);
    assert.match(err(await call(ctx, 'POST', '/dodla-repayments', A.token, { amount: owed + 1000, mode: 'UPI' }), 409), /You owe Dodla only/);
    const r = ok(await call(ctx, 'POST', '/dodla-repayments', A.token, { amount: 20000, mode: 'UPI', utr: 'abc123' }), 201);
    assert.equal((await books()).account.net, -owed, 'counts only once approved');
    assert.equal((await call(ctx, 'POST', `/dodla-repayments/${r.id}/review`, mgmt, { decision: 'Approved' })).statusCode, 403, 'pay role decides repayments');
    assert.match(err(await call(ctx, 'POST', `/dodla-repayments/${r.id}/review`, accts, { decision: 'Rejected' }), 400), /Add a note/);
    ok(await call(ctx, 'POST', `/dodla-repayments/${r.id}/review`, accts, { decision: 'Approved' }));
    assert.equal((await books()).account.net, -owed + 20000);
    assert.equal(err(await call(ctx, 'POST', `/dodla-repayments/${r.id}/review`, accts, { decision: 'Approved' }), 409), 'This repayment has already been decided.');
    assert.equal(err(await call(ctx, 'POST', '/dodla-repayments', B.token, { amount: 10 }), 409), 'Nothing is owed to Dodla right now.');
  });
  test('adjustments need the decide role and a reason', async () => {
    assert.equal((await call(ctx, 'POST', '/adjustments', accts, { supplierId: A.id, dir: 'credit', amount: 100, reason: 'x' })).statusCode, 403);
    assert.equal(err(await call(ctx, 'POST', '/adjustments', mgmt, { supplierId: A.id, dir: 'credit', amount: 100, reason: '' }), 400), 'Enter the reason and the approval reference.');
    const before = (await books()).account.net;
    ok(await call(ctx, 'POST', '/adjustments', mgmt, { supplierId: A.id, dir: 'credit', amount: 500, reason: 'Freight refund · ref MD/12' }), 201);
    assert.equal((await books()).account.net, before + 500);
  });
});

describe('books, position and privacy', () => {
  test('staff see a supplier’s books; suppliers only their own', async () => {
    const mine = await books();
    const staffView = ok(await call(ctx, 'GET', `/suppliers/${A.id}/books`, accts));
    assert.deepEqual(staffView.account, mine.account);
    assert.equal((await call(ctx, 'GET', `/suppliers/${A.id}/books`, B.token)).statusCode, 403);
    const pos = ok(await call(ctx, 'GET', '/funds-position', mgmt));
    assert.equal(pos.suppliers.find((s: any) => s.id === A.id).available, mine.fundsInHand.available);
  });
  test('the funds-in-hand card adds up: received − to farmers − own expenses', async () => {
    const f = (await books()).fundsInHand;
    assert.equal(f.available, f.received - f.givenToFarmers - f.ownExpenses);
  });
});

describe('attachments', () => {
  test('a supplier attaches a bill to its own purchase; others cannot', async () => {
    const fid = (await call(ctx, 'GET', '/farmers', A.token)).json()[0].id;
    const pid = ok(await call(ctx, 'GET', `/farmers/${fid}`, A.token)).purchases[0].id;
    const up = (t: string) => { const m = multipart(JPEG, 'bill.jpg', 'image/jpeg'); return ctx.app.inject({ method: 'POST', url: `/attachments/purchase/${pid}`, headers: { ...m.headers, authorization: `Bearer ${t}` }, payload: m.body }); };
    const a = ok(await up(A.token), 201);
    assert.equal((await up(B.token)).statusCode, 404);
    assert.equal((await up(accts)).statusCode, 403, 'staff do not attach to a supplier’s purchases');
    assert.equal((await call(ctx, 'GET', `/files/${a.id}`, accts)).statusCode, 200);
    assert.equal((await call(ctx, 'GET', `/files/${a.id}`, B.token)).statusCode, 404);
    assert.equal(ok(await call(ctx, 'GET', `/attachments/purchase/${pid}`, A.token)).length, 1);
  });
});

describe('lists for the phone screens', () => {
  test('purchases: a supplier sees its own with lines and farmer; staff pass supplierId', async () => {
    const mine = ok(await call(ctx, 'GET', '/purchases', A.token));
    assert.ok(mine.length > 0);
    const p = mine[0];
    assert.equal(typeof p.farmer, 'string'); assert.match(p.farmerCode, /^FM-/);
    assert.ok(p.lines.length >= 1); assert.equal(p.lines[0].material.length > 0, true);
    assert.equal(p.value, p.lines.reduce((a: number, l: { value: number }) => a + l.value, 0));
    assert.ok(mine.every((x: { date: string }, i: number) => i === 0 || mine[i - 1].date >= x.date), 'newest first');
    assert.deepEqual(ok(await call(ctx, 'GET', `/purchases?supplierId=${A.id}`, accts)).map((x: { id: number }) => x.id), mine.map((x: { id: number }) => x.id));
    assert.ok(ok(await call(ctx, 'GET', '/purchases', B.token)).every((x: { id: number }) => !mine.some((m: { id: number }) => m.id === x.id)), 'never another supplier’s');
    assert.equal((await call(ctx, 'GET', '/purchases', accts)).statusCode, 400, 'staff must say which supplier');
  });
  test('invoices carry their material lines; counts include farmers', async () => {
    const inv = ok(await call(ctx, 'GET', `/invoices?supplierId=${A.id}`, accts));
    assert.ok(inv.length > 0);
    for (const i of inv) { assert.ok(i.lines.length >= 1); assert.equal(Math.round(i.lines.reduce((a: number, l: { kg: number }) => a + l.kg, 0)), Math.round(i.kg)); }
    const c = ok(await call(ctx, 'GET', '/overview/counts', mgmt));
    const all = await Promise.all([A, B].map(s => call(ctx, 'GET', `/farmers?supplierId=${s.id}`, mgmt).then(r => r.json().filter((f: { active: boolean }) => f.active).length)));
    assert.ok(c.farmers >= all.reduce((a, n) => a + n, 0));
  });
});

describe('scanned entries and inactive farmers', () => {
  test('a purchase or invoice filled from a scan is marked scanned; typed ones are not', async () => {
    const fid = (await addFarmer('Scan Farmer', '9876500170')).id;
    const typed = ok(await buy(fid, 1000, '2026-11-25'), 201);
    const scanned = ok(await call(ctx, 'POST', `/farmers/${fid}/purchases`, A.token, { date: '2026-11-26', scanned: true, lines: [{ materialId: 'fresh', qty: 1, unit: 'MT', rate: 1000, value: 1000 }] }), 201);
    const page = ok(await call(ctx, 'GET', `/farmers/${fid}`, A.token));
    const by = (id: number) => page.purchases.find((p: { id: number }) => p.id === id);
    assert.equal(by(typed.id).scanned, false); assert.equal(by(scanned.id).scanned, true);
    assert.equal(ok(await call(ctx, 'GET', '/purchases', A.token)).find((p: { id: number }) => p.id === scanned.id).scanned, true);
    const inv = ok(await call(ctx, 'POST', '/invoices', A.token, { invNo: 'SCAN/1', scanned: true, lines: [{ materialId: 'fresh', qty: 1, unit: 'kg', value: 10 }] }), 201);
    assert.equal(ok(await call(ctx, 'GET', `/invoices/${inv.id}`, A.token)).scanned, true);
    assert.equal(ok(await call(ctx, 'GET', `/invoices?supplierId=${A.id}`, accts)).find((i: { id: number }) => i.id === inv.id).scanned, true);
  });
  test('Mark inactive / Reactivate: own farmers only; records stay', async () => {
    const fid = (await addFarmer('Pause Farmer', '9876500171')).id;
    const r = ok(await call(ctx, 'POST', `/farmers/${fid}/active`, A.token, { active: false }));
    assert.deepEqual(r.message, { code: '{f} marked inactive. Past records are unchanged.', params: { f: 'Pause Farmer' } });
    assert.equal(ok(await call(ctx, 'GET', `/farmers/${fid}`, A.token)).farmer.active, false);
    assert.equal((await call(ctx, 'POST', `/farmers/${fid}/active`, B.token, { active: true })).statusCode, 404, 'another supplier’s farmer');
    assert.equal((await call(ctx, 'POST', `/farmers/${fid}/active`, accts, { active: true })).statusCode, 403, 'staff do not change a supplier’s farmers');
    assert.equal(ok(await call(ctx, 'POST', `/farmers/${fid}/active`, A.token, { active: true })).active, true);
  });
});

describe('concurrency', () => {
  test('two payments at once cannot together exceed the funds in hand', async () => {
    const C = await supplier('race.supplier', '9000000150');
    ok(await fund(10000, 'advance', C.id), 201);
    const f1 = (await addFarmer('Race One', '9876500150', C.token)).id, f2 = (await addFarmer('Race Two', '9876500151', C.token)).id;
    const [r1, r2] = await Promise.all([pay(f1, 7000, '2026-11-20', C.token), pay(f2, 7000, '2026-11-20', C.token)]);
    assert.deepEqual([r1.statusCode, r2.statusCode].sort(), [201, 409]);
    assert.equal((await books(C.token)).fundsInHand.available, 3000);
  });
});

void PW; void admin;
