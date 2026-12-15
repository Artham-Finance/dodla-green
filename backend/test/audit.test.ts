// The audit trail: every record carries the user ID that created it, every
// create / change / approval / sign-in is logged with who and when, the log
// cannot be altered, and each side sees only what it may.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { call, form, pendingSupplier, PW, signIn, setup, staff, type Ctx } from './helpers.js';

let ctx: Ctx;
let admin: string, mgmt: string, accts: string;
let A: { id: number; token: string }, B: { id: number; token: string };
let ravi = '', fid = 0;
const ok = (r: { statusCode: number; body: string }, code = 200) => { assert.equal(r.statusCode, code, r.body); return JSON.parse(r.body); };
const rows = (sql: string, args: unknown[] = []) => ctx.db.query(sql, args).then(r => r.rows);
const log = (where: string, args: unknown[] = []) => rows(`select * from audit_log where ${where} order by id`, args);

before(async () => {
  ctx = await setup();
  admin = await staff(ctx, 'a.admin', 'admin');
  mgmt = await staff(ctx, 'm.mgmt', 'management');
  accts = await staff(ctx, 'c.accts', 'accounts');
  const r = await call(ctx, 'POST', '/suppliers', mgmt, form({ login: 'godavari.tc', mobile: '9000000101', gstin: '', name: 'Godavari Traders', contact: 'K. Prasad' }));
  A = { id: ok(r, 201).id, token: await signIn(ctx, 'supplier', 'godavari.tc') };
  B = { id: ok(await call(ctx, 'POST', '/suppliers', mgmt, form({ login: 'lakshmi.agro', mobile: '9000000102', gstin: '', name: 'Lakshmi Agro' })), 201).id, token: await signIn(ctx, 'supplier', 'lakshmi.agro') };
  ok(await call(ctx, 'POST', '/funds', accts, { supplierId: A.id, kind: 'advance', amount: 100000, utr: 'UTR1', date: '2026-12-01' }), 201);
  ok(await call(ctx, 'POST', '/me/team', A.token, { name: 'Ravi Kumar', job: 'Accountant', login: 'ravi.acc', password: PW }), 201);
  ravi = await signIn(ctx, 'supplier', 'ravi.acc');
});
after(async () => { await ctx.app.close(); await ctx.db.end(); });

describe('audit trail', () => {
  test('every record a sub-user creates carries their user ID, and is logged', async () => {
    fid = ok(await call(ctx, 'POST', '/farmers', ravi, { name: 'Ramesh Reddy', mobile: '9876500001', village: 'Armoor', state: 'Telangana', city: 'Nizamabad' }), 201).id;
    ok(await call(ctx, 'POST', `/farmers/${fid}/pay`, ravi, { amount: 20000, mode: 'UPI', purpose: 'Seeds', date: '2026-12-02' }), 201);
    ok(await call(ctx, 'POST', `/farmers/${fid}/repayments`, A.token, { amount: 1000, mode: 'Cash', date: '2026-12-03' }), 201);
    ok(await call(ctx, 'POST', `/farmers/${fid}/purchases`, ravi, { date: '2026-12-04', lines: [{ materialId: 'fresh', qty: 1, unit: 'MT', rate: 30, value: 30000 }] }), 201);
    ok(await call(ctx, 'POST', '/own-expenses', ravi, { categoryId: 'jcb', amount: 500, mode: 'Cash', date: '2026-12-04' }), 201);
    const raviId = Number((await rows(`select id from supplier_users where login = 'ravi.acc'`))[0].id);
    for (const t of ['farmers', 'farmer_advances', 'purchases', 'own_expenses']) {
      const [x] = await rows(`select created_by_kind, created_by_id, created_by_login, by_name, created_at from ${t} where supplier_id = $1 order by id limit 1`, [A.id]);
      assert.deepEqual([x.created_by_kind, Number(x.created_by_id), x.created_by_login, x.by_name], ['supplier_user', raviId, 'ravi.acc', 'Ravi Kumar'], t);
      assert.ok(x.created_at, t + ' has a time');
      const [l] = await log(`entity = $1 and action = 'create' and supplier_id = $2`, [t, A.id]);
      assert.equal(l.actor_kind, 'supplier_user'); assert.equal(l.actor_login, 'ravi.acc'); assert.equal(l.actor_name, 'Ravi Kumar'); assert.ok(l.at);
    }
    // the main login's own entry: the main login's user ID
    const [rep] = await rows('select created_by_kind, created_by_login from farmer_repayments where supplier_id = $1', [A.id]);
    assert.deepEqual([rep.created_by_kind, rep.created_by_login], ['supplier', 'godavari.tc']);
    // Dodla's funds: the staff user ID
    const [f] = await rows('select created_by_kind, created_by_login from funds where supplier_id = $1', [A.id]);
    assert.deepEqual([f.created_by_kind, f.created_by_login], ['staff', 'c.accts']);
    // the detail Dodla staff open shows it
    const adv = (await rows('select id from farmer_advances where supplier_id = $1', [A.id]))[0].id;
    const d = ok(await call(ctx, 'GET', `/activity/advance/${adv}`, mgmt));
    assert.equal(d.record.byLogin, 'ravi.acc'); assert.equal(d.record.byKind, 'supplier_user');
  });

  test('changes are logged with before and after, by whoever made them', async () => {
    const adv = (await rows('select id from farmer_advances where supplier_id = $1', [A.id]))[0].id;
    ok(await call(ctx, 'PATCH', `/advances/${adv}`, A.token, { amount: 18000, why: 'Typed wrong' }));
    const [e] = await log(`entity = 'farmer_advances' and entity_id = $1 and action = 'edit'`, [String(adv)]);
    assert.equal(e.actor_login, 'godavari.tc'); assert.deepEqual(e.changes.amount, [20000, 18000]);
    ok(await call(ctx, 'POST', `/farmers/${fid}/active`, ravi, { active: false }));
    const [s] = await log(`entity = 'farmers' and action = 'switch_off'`);
    assert.equal(s.actor_login, 'ravi.acc');
  });

  test('approval: created by and approved by, each with the time', async () => {
    const p = await pendingSupplier(ctx, { login: 'self.reg', mobile: '9000000103', gstin: '', name: 'Self Registered' });
    ok(await call(ctx, 'POST', `/suppliers/${p.id}/status`, mgmt, { status: 'Active', note: 'KYC checked' }));
    const s = ok(await call(ctx, 'GET', `/suppliers/${p.id}`, admin));
    assert.equal(s.createdBy.kind, 'system');     // made outside the API, as tests stand in for old self-registrations
    assert.equal(s.approvedBy.login, 'm.mgmt'); assert.equal(s.approvedBy.kind, 'staff'); assert.ok(s.approvedBy.at);
    const [st] = await log(`entity = 'suppliers' and entity_id = $1 and action = 'status'`, [String(p.id)]);
    assert.equal(st.actor_login, 'm.mgmt'); assert.deepEqual(st.changes.status, ['Pending', 'Active']);
    // registered by Dodla: created and approved by the same staff member
    const a = ok(await call(ctx, 'GET', `/suppliers/${A.id}`, admin));
    assert.equal(a.createdBy.login, 'm.mgmt'); assert.equal(a.approvedBy.login, 'm.mgmt');
    // a later suspension is logged, the approval stays
    ok(await call(ctx, 'POST', `/suppliers/${p.id}/status`, mgmt, { status: 'Suspended', note: 'Check' }));
    assert.equal(ok(await call(ctx, 'GET', `/suppliers/${p.id}`, admin)).approvedBy.login, 'm.mgmt');
    assert.equal((await log(`entity = 'suppliers' and entity_id = $1 and action = 'status'`, [String(p.id)])).length, 2);
  });

  test('team, staff users, masters, passwords and sign-ins are logged; no passwords in the log', async () => {
    const u = (await rows(`select id from supplier_users where login = 'ravi.acc'`))[0].id;
    assert.equal((await call(ctx, 'POST', `/me/team/${u}/password`, A.token, { password: 'another-pass-1' })).statusCode, 204);
    ok(await call(ctx, 'POST', '/masters/bank-accounts', admin, { label: 'SBI Current 9911' }), 201);
    ok(await call(ctx, 'POST', '/users', admin, { name: 'New Accounts', login: 'n.accts', role: 'accounts', password: PW }), 201);
    const pw = await log(`entity = 'supplier_users' and action = 'password'`);
    assert.equal(pw.length, 1); assert.equal(pw[0].actor_login, 'godavari.tc');
    assert.equal((await log(`entity = 'bank_accounts' and actor_login = 'a.admin'`)).length, 1);
    assert.equal((await log(`entity = 'staff_users' and action = 'create' and actor_login = 'a.admin'`)).length, 1);
    const ins = await log(`entity = 'sessions' and action = 'sign_in' and actor_login = 'ravi.acc'`);
    assert.equal(ins.length, 1); assert.equal(ins[0].actor_kind, 'supplier_user'); assert.equal(Number(ins[0].supplier_id), A.id);
    const all = JSON.stringify(await rows('select changes from audit_log'));
    assert.ok(!all.includes('password_hash') && !all.includes('$2a$') && !all.includes('$2b$'), 'no password hashes');
  });

  test('every app write names a person: nothing is logged as "system" except test set-up', async () => {
    const sys = await log(`actor_kind = 'system' and entity not in ('staff_users', 'suppliers', 'supplier_documents')`);
    assert.deepEqual(sys.map((r: any) => r.entity), []);
  });

  test('a write outside any request never borrows the last person\'s name', async () => {
    ok(await call(ctx, 'GET', '/me', admin));   // a request as Admin uses a connection
    for (let i = 0; i < 12; i++) await ctx.db.query(`insert into bank_accounts (label) values ($1)`, ['Direct ' + i]);
    const r = await log(`entity = 'bank_accounts' and changes->>'label' like 'Direct %'`);
    assert.equal(r.length, 12); assert.ok(r.every((x: any) => x.actor_kind === 'system'), JSON.stringify(r.map((x: any) => x.actor_login)));
  });

  test('the log cannot be changed or removed', async () => {
    await assert.rejects(ctx.db.query(`update audit_log set actor_login = 'someone'`), /cannot be changed/);
    await assert.rejects(ctx.db.query('delete from audit_log'), /cannot be changed/);
  });

  test('staff see everything and filter by person, supplier and record type', async () => {
    const all = ok(await call(ctx, 'GET', '/audit?limit=200', mgmt));
    assert.ok(all.total >= 15);
    const r = ok(await call(ctx, 'GET', `/audit?actor=RAVI.ACC&supplierId=${A.id}`, mgmt));
    assert.ok(r.total >= 5 && r.items.every((x: any) => x.actor.login === 'ravi.acc'));
    const pay = ok(await call(ctx, 'GET', '/audit?entity=farmer_advances', mgmt)).items;
    assert.ok(pay.some((x: any) => x.action === 'edit' && /amount: ₹20,000\.00 → ₹18,000\.00 · Ramesh Reddy|amount: ₹20,000 → ₹18,000 · Ramesh Reddy/.test(x.summary)), JSON.stringify(pay.map((x: any) => x.summary)));
    const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    assert.equal(ok(await call(ctx, 'GET', `/audit?from=${today}&to=${today}`, mgmt)).total, all.total);
    assert.equal(ok(await call(ctx, 'GET', '/audit?to=2020-01-01', mgmt)).total, 0);
    const people = ok(await call(ctx, 'GET', `/audit/people?supplierId=${A.id}`, mgmt));
    assert.ok(people.some((p: any) => p.login === 'ravi.acc' && p.kind === 'supplier_user'));
  });

  test('the main login sees its own business only; sub-users do not see the trail', async () => {
    const mine = ok(await call(ctx, 'GET', `/audit?limit=200&supplierId=${B.id}`, A.token));
    assert.ok(mine.items.length && mine.items.every((x: any) => x.supplierId === A.id));
    assert.ok(mine.items.some((x: any) => x.actor.login === 'ravi.acc'));
    assert.ok(mine.items.some((x: any) => x.actor.login === 'c.accts'), 'Dodla funds to them too');
    assert.equal((await call(ctx, 'GET', '/audit', await signIn(ctx, 'supplier', 'ravi.acc', 'another-pass-1'))).statusCode, 403);
    assert.equal((await call(ctx, 'GET', '/audit')).statusCode, 401);
  });
});
