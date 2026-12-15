// A master supplier's team: one main login plus up to three sub-users who
// record into the same books, marked with who entered each entry.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { call, form, JPEG, multipart, PW, signIn, setup, staff, auth, type Ctx } from './helpers.js';

let ctx: Ctx;
let mgmt: string;
let A: { id: number; token: string }, B: { id: number; token: string };
const ok = (r: { statusCode: number; body: string }, code = 200) => { assert.equal(r.statusCode, code, r.body); return JSON.parse(r.body); };
const code = (r: { statusCode: number }) => r.statusCode;
const user = (over: Record<string, unknown> = {}) => ({ name: 'Ravi Kumar', job: 'Accountant', login: 'ravi.acc', mobile: '9000011111', password: PW, ...over });

async function supplier(login: string, mobile: string, contact: string) {
  const r = await call(ctx, 'POST', '/suppliers', mgmt, form({ login, mobile, gstin: '', name: login + ' Traders', contact }));
  assert.equal(r.statusCode, 201, r.body);
  return { id: r.json().id as number, token: await signIn(ctx, 'supplier', login) };
}

before(async () => {
  ctx = await setup();
  mgmt = await staff(ctx, 'm.mgmt', 'management');
  A = await supplier('godavari.tc', '9000000101', 'K. Prasad');
  B = await supplier('lakshmi.agro', '9000000102', 'L. Devi');
  const accts = await staff(ctx, 'c.accts', 'accounts');
  ok(await call(ctx, 'POST', '/funds', accts, { supplierId: A.id, kind: 'advance', amount: 100000, utr: 'UTR1', date: '2026-12-01' }), 201);
});
after(async () => { await ctx.app.close(); await ctx.db.end(); });

describe('team', () => {
  let ravi = 0, ravTok = '';

  test('the main login adds sub-users; at most three', async () => {
    ravi = ok(await call(ctx, 'POST', '/me/team', A.token, user()), 201).id;
    ok(await call(ctx, 'POST', '/me/team', A.token, user({ name: 'Selvi', job: 'Yard manager', login: 'selvi.yard', mobile: undefined })), 201);
    ok(await call(ctx, 'POST', '/me/team', A.token, user({ name: 'Murugan', job: 'Store keeper', login: 'murugan.store', mobile: '9000011113' })), 201);
    const r = await call(ctx, 'POST', '/me/team', A.token, user({ name: 'Fourth', login: 'fourth.one', mobile: undefined }));
    assert.equal(code(r), 409); assert.match(r.json().error, /already have 3 sub-users/);
    const t = ok(await call(ctx, 'GET', '/me/team', A.token));
    assert.equal(t.max, 3); assert.equal(t.users.length, 3);
    assert.deepEqual(t.owner, { name: 'K. Prasad', login: 'godavari.tc', mobile: '9000000101' });
    assert.equal(t.users[0].name, 'Ravi Kumar'); assert.equal(t.users[0].job, 'Accountant'); assert.equal(t.users[0].active, true);
    assert.ok(!('password_hash' in t.users[0]) && !('passwordHash' in t.users[0]));
  });

  test('user IDs, mobiles and names must be free', async () => {
    const add = (o: Record<string, unknown>) => call(ctx, 'POST', '/me/team', B.token, user({ login: 'new.person', name: 'New Person', mobile: undefined, ...o }));
    for (const [o, msg] of [
      [{ login: 'ravi.acc' }, /user ID is already taken/],            // another supplier's sub-user
      [{ login: 'godavari.tc' }, /user ID is already taken/],         // a master supplier
      [{ login: 'm.mgmt' }, /user ID is already taken/],              // Dodla staff
      [{ mobile: '9000011111' }, /mobile number is already in use/],  // a sub-user's mobile
      [{ mobile: '9000000101' }, /mobile number is already in use/],  // a master supplier's mobile
      [{ name: 'L. Devi' }, /already has this name/],                 // the owner's own name
      [{ login: 'ab' }, /user ID of at least 4/],
      [{ password: 'short' }, /At least 8/],
    ] as const) {
      const r = await add(o);
      assert.equal(code(r), o.login === 'ab' || o.password ? 400 : 409, JSON.stringify(o) + r.body);
      assert.match(r.json().error, msg);
    }
    // a master supplier cannot be registered with a sub-user's user ID or mobile
    assert.equal(code(await call(ctx, 'POST', '/suppliers', mgmt, form({ login: 'ravi.acc', mobile: '9000000199', gstin: '' }))), 409);
    assert.equal(code(await call(ctx, 'POST', '/suppliers', mgmt, form({ login: 'fresh.one', mobile: '9000011111', gstin: '' }))), 409);
  });

  test('a sub-user signs in with user ID or mobile and works in the supplier\'s books', async () => {
    ravTok = await signIn(ctx, 'supplier', 'ravi.acc');
    await signIn(ctx, 'supplier', '90000 11111');
    const me = ok(await call(ctx, 'GET', '/me', ravTok));
    assert.equal(me.id, A.id); assert.equal(me.owner, false); assert.equal(me.userName, 'Ravi Kumar'); assert.equal(me.job, 'Accountant');
    assert.equal(me.name, 'godavari.tc Traders'); assert.equal(me.status, 'Active');
    const owner = ok(await call(ctx, 'GET', '/me', A.token));
    assert.equal(owner.owner, true); assert.equal(owner.userName, 'K. Prasad');

    const fid = ok(await call(ctx, 'POST', '/farmers', ravTok, { name: 'Ramesh Reddy', mobile: '9876500001', village: 'Armoor', state: 'Telangana', city: 'Nizamabad' }), 201).id;
    ok(await call(ctx, 'POST', `/farmers/${fid}/pay`, ravTok, { amount: 5000, mode: 'UPI', purpose: 'Seeds' }), 201);
    ok(await call(ctx, 'POST', `/farmers/${fid}/pay`, A.token, { amount: 1000, mode: 'Cash' }), 201);
    // the owner sees the sub-user's farmer and entries in the same books
    const farmers = ok(await call(ctx, 'GET', '/farmers', A.token));
    assert.ok(JSON.stringify(farmers).includes('Ramesh Reddy'));
    const f = ok(await call(ctx, 'GET', `/farmers/${fid}`, A.token));
    assert.ok(JSON.stringify(f).includes('"by":"Ravi Kumar"'), 'entered by the sub-user');
    assert.ok(JSON.stringify(f).includes('"by":"K. Prasad"'), 'entered by the main login');
    // the other supplier sees none of it
    assert.equal(code(await call(ctx, 'GET', `/farmers/${fid}`, B.token)), 404);
  });

  test('the main login follows the team in Recent activity; filter by who entered', async () => {
    const all = ok(await call(ctx, 'GET', '/activity', A.token));
    assert.equal(all.total, 4);  // funds from Dodla, the farmer, two payments assert.ok(all.items.every((x: any) => x.supplierId === A.id));
    // asking for another supplier still returns only its own
    assert.equal(ok(await call(ctx, 'GET', `/activity?supplierId=${B.id}`, A.token)).total, 4);
    const byRavi = ok(await call(ctx, 'GET', '/activity?by=ravi%20kumar', A.token));
    assert.equal(byRavi.total, 2); assert.ok(byRavi.items.every((x: any) => x.by === 'Ravi Kumar'));
    assert.equal(ok(await call(ctx, 'GET', '/activity?by=K.%20Prasad&type=pay', A.token)).total, 1);
    const d = ok(await call(ctx, 'GET', `/activity/${byRavi.items[0].kind}/${byRavi.items[0].id}`, A.token));
    assert.equal(d.record.by, 'Ravi Kumar');
    // staff see the same names
    assert.equal(ok(await call(ctx, 'GET', `/activity?supplierId=${A.id}&by=Ravi%20Kumar`, mgmt)).total, 2);
  });

  test('sub-users cannot manage the team, see all activity or add KYC', async () => {
    assert.equal(code(await call(ctx, 'GET', '/me/team', ravTok)), 403);
    assert.equal(code(await call(ctx, 'POST', '/me/team', ravTok, user({ login: 'x.user', name: 'X', mobile: undefined }))), 403);
    assert.equal(code(await call(ctx, 'PATCH', `/me/team/${ravi}`, ravTok, { active: false })), 403);
    assert.equal(code(await call(ctx, 'GET', '/activity', ravTok)), 403);
    const m = multipart(JPEG, 'pan.jpg', 'image/jpeg');
    const up = await ctx.app.inject({ method: 'POST', url: `/suppliers/${A.id}/documents?type=PAN%20card`, headers: { ...auth(ravTok), ...m.headers }, payload: m.body });
    assert.equal(up.statusCode, 403, up.body);
    // another supplier's owner cannot touch A's team
    assert.equal(code(await call(ctx, 'PATCH', `/me/team/${ravi}`, B.token, { active: false })), 404);
    assert.equal(code(await call(ctx, 'POST', `/me/team/${ravi}/password`, B.token, { password: 'another-pass-1' })), 404);
  });

  test('switching a sub-user off signs them out; a replacement fits; switching back on is limited', async () => {
    const t = ok(await call(ctx, 'PATCH', `/me/team/${ravi}`, A.token, { active: false }));
    assert.equal(t.active, false);
    assert.equal(code(await call(ctx, 'GET', '/me', ravTok)), 401);
    const r = await ctx.app.inject({ method: 'POST', url: '/auth/login', payload: { kind: 'supplier', login: 'ravi.acc', password: PW } });
    assert.equal(r.statusCode, 403); assert.match(r.json().error, /switched off/);
    ok(await call(ctx, 'POST', '/me/team', A.token, user({ name: 'Kavitha', login: 'kavitha.acc', mobile: undefined })), 201);
    const back = await call(ctx, 'PATCH', `/me/team/${ravi}`, A.token, { active: true });
    assert.equal(code(back), 409); assert.match(back.json().error, /already have 3/);
    // past entries keep his name
    assert.equal(ok(await call(ctx, 'GET', '/activity?by=Ravi%20Kumar', A.token)).total, 2);
    // rename and job change
    const sel = ok(await call(ctx, 'GET', '/me/team', A.token)).users.find((u: any) => u.login === 'selvi.yard');
    const ch = ok(await call(ctx, 'PATCH', `/me/team/${sel.id}`, A.token, { name: 'Selvi R', job: 'Stock keeper', mobile: '9000011112' }));
    assert.equal(ch.name, 'Selvi R'); assert.equal(ch.job, 'Stock keeper'); assert.equal(ch.mobile, '9000011112');
    assert.equal(code(await call(ctx, 'PATCH', `/me/team/${sel.id}`, A.token, { name: 'Kavitha' })), 409);
  });

  test('the main login resets a sub-user\'s password; they are signed out', async () => {
    const tok = await signIn(ctx, 'supplier', 'murugan.store');
    const id = ok(await call(ctx, 'GET', '/me/team', A.token)).users.find((u: any) => u.login === 'murugan.store').id;
    assert.equal(code(await call(ctx, 'POST', `/me/team/${id}/password`, A.token, { password: 'new-password-9' })), 204);
    assert.equal(code(await call(ctx, 'GET', '/me', tok)), 401);
    await assert.rejects(signIn(ctx, 'supplier', 'murugan.store'));
    await signIn(ctx, 'supplier', 'murugan.store', 'new-password-9');
  });

  test('Dodla staff see the team on the supplier', async () => {
    const t = ok(await call(ctx, 'GET', `/suppliers/${A.id}/team`, mgmt));
    assert.equal(t.users.length, 4); assert.equal(t.users.filter((u: any) => u.active).length, 3);
    assert.equal(code(await call(ctx, 'GET', `/suppliers/${A.id}/team`, A.token)), 403);
  });

  test('Dodla Admin and Management add and manage sub-users; Accounts cannot', async () => {
    const accts = await signIn(ctx, 'staff', 'c.accts');
    const base = `/suppliers/${B.id}/team`;
    const r0 = await call(ctx, 'POST', base, accts, user({ name: 'Anbu', login: 'anbu.b', mobile: undefined }));
    assert.equal(code(r0), 403, r0.body);
    const anbu = ok(await call(ctx, 'POST', base, mgmt, user({ name: 'Anbu', job: 'Accountant', login: 'anbu.b', mobile: '9000022221' })), 201);
    // the supplier's main login sees the person Dodla added, and the audit trail says who
    assert.equal(ok(await call(ctx, 'GET', '/me/team', B.token)).users[0].login, 'anbu.b');
    const log = ok(await call(ctx, 'GET', '/audit?entity=supplier_users', B.token)).items;
    assert.equal(log[0].actor.login, 'm.mgmt'); assert.equal(log[0].actor.kind, 'staff');
    // they can sign in at once
    const tok = await signIn(ctx, 'supplier', 'anbu.b');
    assert.equal(ok(await call(ctx, 'GET', '/me', tok)).userName, 'Anbu');
    // rename, new password (signed out), switch off
    assert.equal(ok(await call(ctx, 'PATCH', `${base}/${anbu.id}`, mgmt, { job: 'Yard manager' })).job, 'Yard manager');
    assert.equal(code(await call(ctx, 'POST', `${base}/${anbu.id}/password`, mgmt, { password: 'another-pass-2' })), 204);
    assert.equal(code(await call(ctx, 'GET', '/me', tok)), 401);
    assert.equal(ok(await call(ctx, 'PATCH', `${base}/${anbu.id}`, mgmt, { active: false })).active, false);
    // a person of another supplier cannot be changed through this one
    const other = ok(await call(ctx, 'GET', `/suppliers/${A.id}/team`, mgmt)).users[0].id;
    assert.equal(code(await call(ctx, 'PATCH', `${base}/${other}`, mgmt, { active: false })), 404);
    // the limit of three holds for Dodla too
    ok(await call(ctx, 'PATCH', `${base}/${anbu.id}`, mgmt, { active: true }));
    for (const [n, l] of [['Bala', 'bala.b'], ['Chitra', 'chitra.b']]) ok(await call(ctx, 'POST', base, mgmt, user({ name: n, login: l, mobile: undefined })), 201);
    const r = await call(ctx, 'POST', base, mgmt, user({ name: 'Dinesh', login: 'dinesh.b', mobile: undefined }));
    assert.equal(code(r), 409); assert.match(r.json().error, /This master supplier already has 3 sub-users/);
    // suppliers cannot use the staff route
    assert.equal(code(await call(ctx, 'POST', base, B.token, user({ name: 'Eswar', login: 'eswar.b', mobile: undefined }))), 403);
  });

  test('a suspended supplier\'s sub-users are suspended too', async () => {
    const tok = await signIn(ctx, 'supplier', 'kavitha.acc');
    ok(await call(ctx, 'POST', `/suppliers/${A.id}/status`, mgmt, { status: 'Suspended', note: 'Check' }));
    assert.equal(ok(await call(ctx, 'GET', '/me', tok)).status, 'Suspended');
    const r = await call(ctx, 'POST', '/own-expenses', tok, { categoryId: 'jcb', amount: 100, mode: 'Cash' });
    assert.equal(r.statusCode, 403, r.body);
  });
});
