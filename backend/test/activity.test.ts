// Recent activity (staff): every supplier entry in one list, filters by
// supplier and type, and full details for each entry.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { call, form, signIn, setup, staff, type Ctx } from './helpers.js';

let ctx: Ctx;
let mgmt: string, accts: string;
let A: { id: number; token: string }, B: { id: number; token: string };
const ok = (r: { statusCode: number; body: string }, code = 200) => { assert.equal(r.statusCode, code, r.body); return JSON.parse(r.body); };

async function supplier(login: string, mobile: string) {
  const r = await call(ctx, 'POST', '/suppliers', mgmt, form({ login, mobile, gstin: '', name: login }));
  assert.equal(r.statusCode, 201, r.body);
  return { id: r.json().id as number, token: await signIn(ctx, 'supplier', login) };
}
const feed = (q = '', t = mgmt) => call(ctx, 'GET', '/activity' + q, t).then(r => ok(r));

let fid = 0, invId = 0;
before(async () => {
  ctx = await setup();
  mgmt = await staff(ctx, 'm.mgmt', 'management');
  accts = await staff(ctx, 'c.accts', 'accounts');
  A = await supplier('godavari.tc', '9000000101');
  B = await supplier('lakshmi.agro', '9000000102');
  // A: funds, a farmer, Pay farmer (split into a payment and an advance), a purchase, a repayment, an own expense, an invoice, a repayment to Dodla
  ok(await call(ctx, 'POST', '/funds', accts, { supplierId: A.id, kind: 'advance', amount: 200000, utr: 'UTR1', date: '2026-11-01', purpose: 'Season advance' }), 201);
  fid = ok(await call(ctx, 'POST', '/farmers', A.token, { name: 'Ramesh Reddy', mobile: '9876500001', village: 'Armoor', state: 'Telangana', city: 'Nizamabad' }), 201).id;
  ok(await call(ctx, 'POST', `/farmers/${fid}/pay`, A.token, { amount: 100000, mode: 'UPI', date: '2026-11-05', purpose: 'Seeds and planting' }), 201);
  ok(await call(ctx, 'POST', `/farmers/${fid}/purchases`, A.token, { date: '2026-11-20', lines: [{ materialId: 'fresh', qty: 4, unit: 'MT', rate: 30, value: 120000 }, { materialId: 'leaf', qty: 1, unit: 'MT', rate: 8, value: 8000 }] }), 201);
  ok(await call(ctx, 'POST', `/farmers/${fid}/pay`, A.token, { amount: 30000, mode: 'Cash', date: '2026-11-22' }), 201);
  ok(await call(ctx, 'POST', '/own-expenses', A.token, { categoryId: 'jcb', amount: 2000, mode: 'Cash', date: '2026-11-23', remarks: 'Loading' }), 201);
  invId = ok(await call(ctx, 'POST', '/invoices', A.token, { invNo: 'GTC/101', date: '2026-11-24', lines: [{ materialId: 'fresh', qty: 4, unit: 'MT', value: 140000 }] }), 201).id;
  ok(await call(ctx, 'POST', '/dodla-repayments', A.token, { amount: 5000, mode: 'UPI', utr: 'r1', date: '2026-11-25' }), 201);
  // B: one farmer only
  ok(await call(ctx, 'POST', '/farmers', B.token, { name: 'Padma Rani', mobile: '9876500002', village: 'Kodumudi', state: 'Tamil Nadu', city: 'Erode' }), 201);
});
after(async () => { await ctx.app.close(); await ctx.db.end(); });

describe('activity list', () => {
  test('staff only', async () => {
    assert.equal((await call(ctx, 'GET', '/activity', A.token)).statusCode, 403);
    assert.equal((await call(ctx, 'GET', '/activity')).statusCode, 401);
    assert.equal((await call(ctx, 'GET', '/activity/farmer/1', A.token)).statusCode, 403);
  });

  test('every kind of entry, newest first, with supplier and farmer names', async () => {
    const r = await feed();
    const kinds = r.items.map((x: any) => x.kind).sort();
    // Pay ₹30,000 after a ₹1,28,000 purchase against a ₹1,00,000 advance: ₹28,000 against supply + ₹2,000 advance
    assert.deepEqual(kinds, ['advance', 'advance', 'farmer', 'farmer', 'fund', 'invoice', 'own_expense', 'payment', 'purchase', 'supplier_repayment'].sort());
    assert.equal(r.total, 10);
    const dates = r.items.map((x: any) => String(x.date).slice(0, 10));
    const recDates = dates.filter((_: string, i: number) => r.items[i].kind !== 'farmer');
    assert.deepEqual(recDates, [...recDates].sort().reverse(), 'newest first');
    const buy = r.items.find((x: any) => x.kind === 'purchase');
    assert.equal(buy.type, 'purchase'); assert.equal(buy.amount, 128000); assert.equal(buy.farmer, 'Ramesh Reddy'); assert.equal(buy.supplier, 'godavari.tc');
    assert.match(buy.description, /^5\.00 MT · /); assert.match(buy.description, /Coleus Wet Root/); assert.match(buy.description, /Coleus Wet Stem/);
    const f = r.items.find((x: any) => x.kind === 'fund');
    assert.equal(f.description, 'Funds sent (advance) · UTR UTR1'); assert.equal(f.farmer, null);
    const nf = r.items.find((x: any) => x.kind === 'farmer' && x.farmer === 'Ramesh Reddy');
    assert.equal(nf.amount, null); assert.match(nf.description, /^FM-2001 · 9876500001 · Armoor, Nizamabad$/);
    // the two parts of the same Pay farmer keep the order they were saved in
    const pays = r.items.filter((x: any) => String(x.date).slice(0, 10) === '2026-11-22').map((x: any) => x.kind);
    assert.deepEqual(pays, ['advance', 'payment']);
  });

  test('filters by supplier and by type, together', async () => {
    assert.equal((await feed(`?supplierId=${B.id}`)).total, 1);
    const pay = await feed('?type=pay');
    assert.deepEqual(pay.items.map((x: any) => x.kind).sort(), ['advance', 'advance', 'payment']);
    assert.equal((await feed(`?supplierId=${B.id}&type=pay`)).total, 0);
    assert.equal((await feed(`?supplierId=${A.id}&type=farmer`)).total, 1);
    assert.equal((await call(ctx, 'GET', '/activity?type=nope', mgmt)).statusCode, 400);
  });

  test('pages through with limit and offset', async () => {
    const p1 = await feed('?limit=4'), p2 = await feed('?limit=4&offset=4'), p3 = await feed('?limit=4&offset=8'), past = await feed('?limit=4&offset=40');
    assert.equal(p1.items.length, 4); assert.equal(p3.items.length, 2); assert.equal(past.items.length, 0); assert.equal(past.total, 10);
    const ids = [...p1.items, ...p2.items, ...p3.items].map((x: any) => x.kind + x.id);
    assert.equal(new Set(ids).size, 10);
  });

  test('a new entry shows up straight away', async () => {
    // dated today, like the farmers (a farmer's date is the day it was added)
    ok(await call(ctx, 'POST', `/farmers/${fid}/repayments`, A.token, { amount: 1000, mode: 'Cash' }), 201);
    const top = (await feed('?limit=1')).items[0];
    assert.equal(top.kind, 'farmer_repayment'); assert.equal(top.type, 'farmer_repayment'); assert.equal(top.amount, 1000); assert.equal(top.description, 'Advance repaid · Cash');
  });
});

describe('activity details', () => {
  const one = async (kind: string, q = '') => {
    const it = (await feed('?limit=200' + q)).items.find((x: any) => x.kind === kind);
    return ok(await call(ctx, 'GET', `/activity/${kind}/${it.id}`, accts));
  };

  test('a farmer: contact, bank and who registered them', async () => {
    const d = await one('farmer', `&supplierId=${A.id}`);
    assert.equal(d.farmer.name, 'Ramesh Reddy'); assert.equal(d.farmer.mobile, '9876500001'); assert.equal(d.farmer.village, 'Armoor');
    assert.equal(d.supplier.code, 'MS-101'); assert.ok(d.farmer.joinedAt); assert.ok('bank' in d.farmer);
  });
  test('an advance: mode, purpose and corrections', async () => {
    const it = (await feed('?type=pay')).items.find((x: any) => x.kind === 'advance' && x.amount === 100000);
    ok(await call(ctx, 'PATCH', `/advances/${it.id}`, A.token, { amount: 90000, date: '2026-11-05', mode: 'UPI', why: 'Typed the wrong amount' }));
    const d = ok(await call(ctx, 'GET', `/activity/advance/${it.id}`, mgmt));
    assert.equal(d.record.amount, 90000); assert.equal(d.record.mode, 'UPI'); assert.equal(d.record.purpose, 'Seeds and planting');
    assert.equal(d.edits.length, 1); assert.equal(Number(d.edits[0].fromAmount), 100000); assert.equal(d.edits[0].note, 'Typed the wrong amount');
    assert.equal(d.farmer.code, 'FM-2001');
  });
  test('a purchase: material lines', async () => {
    const d = await one('purchase');
    assert.equal(d.record.amount, 128000); assert.equal(d.lines.length, 2); assert.equal(d.lines[0].material, 'Coleus Wet Root');
  });
  test('funds, own expense, invoice and repayment to Dodla', async () => {
    const f = await one('fund'); assert.equal(f.record.utr, 'UTR1'); assert.equal(f.record.purpose, 'Season advance'); assert.equal(f.record.kind, 'advance');
    const e = await one('own_expense'); assert.equal(e.record.category, 'JCB'); assert.equal(e.record.remarks, 'Loading');
    const i = ok(await call(ctx, 'GET', `/activity/invoice/${invId}`, mgmt)); assert.equal(i.record.invNo, 'GTC/101'); assert.equal(i.lines.length, 1); assert.equal(i.history[0].status, 'Submitted');
    const s = await one('supplier_repayment'); assert.equal(s.record.utr, 'R1'); assert.equal(s.record.status, 'Submitted'); assert.equal(s.history.length, 1);
  });
  test('an unknown entry is not found', async () => {
    assert.equal((await call(ctx, 'GET', '/activity/advance/999999', mgmt)).statusCode, 404);
    assert.equal((await call(ctx, 'GET', '/activity/nope/1', mgmt)).statusCode, 404);
  });
});
