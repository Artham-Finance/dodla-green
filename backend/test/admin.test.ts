import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { call, form, setup, signIn, staff, type Ctx } from './helpers.js';

let ctx: Ctx;
let admin: string, mgmt: string, accts: string, adminId: number;
before(async () => {
  ctx = await setup();
  admin = await staff(ctx, 'a.admin', 'admin');
  mgmt = await staff(ctx, 'm.mgmt', 'management');
  accts = await staff(ctx, 'c.accts', 'accounts');
  adminId = (await call(ctx, 'GET', '/me', admin)).json().id;
});
after(async () => { await ctx.app.close(); await ctx.db.end(); });

describe('staff users (Admin only)', () => {
  test('only the Admin manages users', async () => {
    for (const t of [mgmt, accts]) {
      assert.equal((await call(ctx, 'GET', '/users', t)).statusCode, 403);
      assert.equal((await call(ctx, 'POST', '/users', t, { name: 'X', login: 'x.user', role: 'admin', password: 'long-enough-1' })).statusCode, 403);
    }
  });
  test('the Admin creates a user who can then sign in', async () => {
    const r = await call(ctx, 'POST', '/users', admin, { name: 'Priya S', login: 'Priya.S', role: 'management', password: 'temp-password-1' });
    assert.equal(r.statusCode, 201, r.body);
    assert.deepEqual({ ...r.json(), id: 0 }, { id: 0, name: 'Priya S', login: 'priya.s', role: 'management', active: true });
    const t = await signIn(ctx, 'staff', 'priya.s', 'temp-password-1');
    assert.equal((await call(ctx, 'GET', '/me', t)).json().role, 'management');
  });
  test('user IDs are unique across staff and suppliers', async () => {
    assert.equal((await call(ctx, 'POST', '/users', admin, { name: 'Dup', login: 'PRIYA.S', role: 'accounts', password: 'long-enough-1' })).statusCode, 409);
    await call(ctx, 'POST', '/suppliers/register', undefined, form({ login: 'sup.login' }));
    assert.equal((await call(ctx, 'POST', '/users', admin, { name: 'Dup', login: 'sup.login', role: 'accounts', password: 'long-enough-1' })).statusCode, 409);
  });
  test('weak input is refused', async () => {
    assert.equal((await call(ctx, 'POST', '/users', admin, { name: 'X', login: 'x', role: 'admin', password: 'long-enough-1' })).statusCode, 400);
    assert.equal((await call(ctx, 'POST', '/users', admin, { name: 'X', login: 'x.user', role: 'owner', password: 'long-enough-1' })).statusCode, 400);
    assert.equal((await call(ctx, 'POST', '/users', admin, { name: 'X', login: 'x.user', role: 'admin', password: 'short' })).statusCode, 400);
  });
  test('role change takes effect on the next request', async () => {
    const id = (await call(ctx, 'GET', '/users', admin)).json().find((u: any) => u.login === 'c.accts').id;
    assert.equal((await call(ctx, 'POST', '/suppliers', accts, form({ mobile: '9000000099', gstin: '', login: 'blocked.x' }))).statusCode, 403);
    assert.equal((await call(ctx, 'PATCH', `/users/${id}`, admin, { role: 'management' })).json().role, 'management');
    assert.equal((await call(ctx, 'POST', '/suppliers', accts, form({ mobile: '9000000099', gstin: '', login: 'allowed.x' }))).statusCode, 201);
  });
  test('the Admin cannot deactivate or demote themselves', async () => {
    assert.equal((await call(ctx, 'PATCH', `/users/${adminId}`, admin, { active: false })).statusCode, 409);
    assert.equal((await call(ctx, 'PATCH', `/users/${adminId}`, admin, { role: 'accounts' })).statusCode, 409);
  });
  test('there is always one active Admin', async () => {
    const r = await call(ctx, 'POST', '/users', admin, { name: 'Second Admin', login: 'second.admin', role: 'admin', password: 'long-enough-1' });
    const second = await signIn(ctx, 'staff', 'second.admin', 'long-enough-1');
    // the second Admin demotes the first: allowed, one Admin remains
    assert.equal((await call(ctx, 'PATCH', `/users/${adminId}`, second, { role: 'management' })).statusCode, 200);
    // nobody else is Admin now, and the second cannot demote themselves
    assert.equal((await call(ctx, 'PATCH', `/users/${r.json().id}`, second, { role: 'accounts' })).statusCode, 409);
    assert.equal((await call(ctx, 'PATCH', `/users/${adminId}`, second, { role: 'admin' })).statusCode, 200);
  });
  test('two Admins demoting each other at once still leave one Admin', async () => {
    const x = (await call(ctx, 'POST', '/users', admin, { name: 'Race X', login: 'race.x', role: 'admin', password: 'long-enough-1' })).json();
    // leave exactly two Admins: race.x and a.admin (second.admin steps down)
    const secondId = (await call(ctx, 'GET', '/users', admin)).json().find((u: any) => u.login === 'second.admin').id;
    assert.equal((await call(ctx, 'PATCH', `/users/${secondId}`, admin, { role: 'accounts' })).statusCode, 200);
    const tx = await signIn(ctx, 'staff', 'race.x', 'long-enough-1');
    const [r1, r2] = await Promise.all([
      call(ctx, 'PATCH', `/users/${x.id}`, admin, { role: 'management' }),
      call(ctx, 'PATCH', `/users/${adminId}`, tx, { role: 'management' }),
    ]);
    // one wins; the other is refused, as 409 (would leave no Admin) or 403 (its
    // sender was demoted a moment earlier) depending on timing
    const codes = [r1.statusCode, r2.statusCode].sort();
    assert.equal(codes[0], 200); assert.ok([403, 409].includes(codes[1]), String(codes));
    const n = (await ctx.db.query(`select count(*)::int n from staff_users where role = 'admin' and active`)).rows[0].n;
    assert.equal(n, 1);
    // restore a.admin as Admin for the tests below
    if (r2.statusCode === 200) await ctx.db.query(`update staff_users set role = 'admin' where id = $1`, [adminId]);
  });
  test('changing a user waits for any other change to the Admins (no lost Admin under concurrency)', async () => {
    // Another transaction holds the Admin rows, as a concurrent demotion would.
    const other = await ctx.db.connect();
    await other.query('begin');
    await other.query(`select id from staff_users where role = 'admin' and active for update`);
    const mgmtId = (await call(ctx, 'GET', '/users', admin)).json().find((u: any) => u.login === 'm.mgmt').id;
    let done = false, pending;
    try {
      pending = call(ctx, 'PATCH', `/users/${mgmtId}`, admin, { name: 'M Mgmt' }).then(r => { done = true; return r; });
      await new Promise(r => setTimeout(r, 400));
      assert.equal(done, false, 'the change must wait for the lock');
    } finally {
      // always release, so a failure here cannot hang the rest of the suite
      await other.query('rollback'); other.release();
    }
    assert.equal((await pending).statusCode, 200);
  });
  test('deactivating ends the user’s sessions', async () => {
    const t = await signIn(ctx, 'staff', 'priya.s', 'temp-password-1');
    const id = (await call(ctx, 'GET', '/me', t)).json().id;
    assert.equal((await call(ctx, 'PATCH', `/users/${id}`, admin, { active: false })).json().active, false);
    assert.equal((await call(ctx, 'GET', '/me', t)).statusCode, 401);
    await assert.rejects(signIn(ctx, 'staff', 'priya.s', 'temp-password-1'));
  });
  test('password reset ends other sessions but keeps the Admin’s own', async () => {
    const other = await signIn(ctx, 'staff', 'a.admin');
    assert.equal((await call(ctx, 'POST', `/users/${adminId}/password`, admin, { password: 'brand-new-pass-1' })).statusCode, 204);
    assert.equal((await call(ctx, 'GET', '/me', admin)).statusCode, 200, 'the session used for the reset stays');
    assert.equal((await call(ctx, 'GET', '/me', other)).statusCode, 401, 'other sessions end');
    assert.ok(await signIn(ctx, 'staff', 'a.admin', 'brand-new-pass-1'));
  });
});

describe('master lists', () => {
  test('the agreed lists are there from the start; no bank accounts', async () => {
    const m = (await call(ctx, 'GET', '/masters', mgmt)).json();
    assert.deepEqual(m.materials.map((x: any) => x.en), ['Coleus Wet Root', 'Coleus Wet Stem', 'Coleus Dry Root', 'Coleus Dry Stem']);
    assert.equal(m.farmCategories.length, 11);
    assert.equal(m.supplierCategories.length, 5);
    assert.deepEqual(m.bankAccounts, []);
    assert.equal(m.materials[2].gstPct, 5);
  });
  test('suppliers read the lists but not Dodla’s bank accounts', async () => {
    const t = await signIn(ctx, 'supplier', 'sup.login');
    const m = (await call(ctx, 'GET', '/masters', t)).json();
    assert.equal(m.materials.length, 4); assert.equal(m.bankAccounts, undefined);
  });
  test('only the Admin changes them', async () => {
    assert.equal((await call(ctx, 'POST', '/masters/bank-accounts', mgmt, { label: 'SBI Current ••••1234' })).statusCode, 403);
    assert.equal((await call(ctx, 'PATCH', '/masters/materials/fresh', accts, { active: false })).statusCode, 403);
  });
  test('add, rename, turn off — with case-insensitive duplicate checks', async () => {
    const b = await call(ctx, 'POST', '/masters/bank-accounts', admin, { label: 'SBI Current ••••1234' });
    assert.equal(b.statusCode, 201);
    assert.equal((await call(ctx, 'POST', '/masters/bank-accounts', admin, { label: 'sbi current ••••1234' })).statusCode, 409);
    assert.equal((await call(ctx, 'POST', '/masters/categories/farm', admin, { en: '  Drip   irrigation ' })).json().en, 'Drip irrigation');
    assert.equal((await call(ctx, 'POST', '/masters/categories/farm', admin, { en: 'labour charges' })).statusCode, 409);
    assert.equal((await call(ctx, 'POST', '/masters/categories/supplier', admin, { en: 'Labour charges' })).statusCode, 409);
    assert.equal((await call(ctx, 'POST', '/masters/categories/other', admin, { en: 'X' })).statusCode, 404);
    assert.equal((await call(ctx, 'POST', '/masters/materials', admin, { en: 'Coleus Leaf', hsn: '1211', gstPct: 5 })).statusCode, 201);
    assert.equal((await call(ctx, 'PATCH', '/masters/materials/fresh', admin, { en: 'Coleus Fresh Root' })).json().en, 'Coleus Fresh Root');
    assert.equal((await call(ctx, 'PATCH', '/masters/materials/leaf', admin, { en: 'coleus fresh root' })).statusCode, 409);
    assert.equal((await call(ctx, 'PATCH', '/masters/categories/supplier/jcb', admin, { active: false })).json().active, false);
    assert.equal((await call(ctx, 'PATCH', `/masters/bank-accounts/${b.json().id}`, admin, { active: false })).json().active, false);
    assert.equal((await call(ctx, 'PATCH', '/masters/materials/nope', admin, { active: false })).statusCode, 404);
  });
});
