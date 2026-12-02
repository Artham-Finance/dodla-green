// Runs against a real PostgreSQL (TEST_DATABASE_URL). Each run starts from an
// empty schema so the migrations are proven on a fresh install.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { migrate } from '../src/migrate.js';
import { seedAdmin } from '../src/seed-admin.js';
import { hashPassword, nextMidnightIST } from '../src/auth.js';
import { buildApp } from '../src/app.js';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL is required (a database the tests may wipe)');
const db = createPool(url);
const quiet = () => {};
let app: Awaited<ReturnType<typeof buildApp>>;
const ADMIN_PW = 'correct-horse-battery-9';

const login = (body: object) => app.inject({ method: 'POST', url: '/auth/login', payload: body });
const me = (token: string) => app.inject({ method: 'GET', url: '/me', headers: { authorization: `Bearer ${token}` } });

before(async () => {
  await db.query('drop schema public cascade; create schema public;');
  await migrate(db, quiet);
  await seedAdmin(db, 'dodla.admin', 'Dodla Admin', ADMIN_PW, quiet);
  await db.query(`insert into staff_users (name, login, role, active, password_hash) values ('Old Staff', 'old.staff', 'accounts', false, $1)`, [await hashPassword('whatever-123')]);
  await db.query(`insert into suppliers (code, name, mobile, status, login, password_hash) values
    ('MS-101', 'Test Traders', '9876543210', 'Active', 'test.traders', $1),
    ('MS-102', 'No Password Co', '9876500000', 'Active', 'nopass.co', null)`, [await hashPassword('supplier-pw-1')]);
  app = await buildApp(db, { loginLimitPerMinute: 1000 });
});
after(async () => { await app.close(); await db.end(); });

describe('migrations and seed', () => {
  test('re-running migrations applies nothing new', async () => {
    assert.deepEqual(await migrate(db, quiet), []);
  });
  test('seed-admin is create-only', async () => {
    assert.equal(await seedAdmin(db, 'dodla.admin', 'Dodla Admin', 'another-password-1', quiet), false);
    const n = (await db.query(`select count(*)::int n from staff_users where role = 'admin'`)).rows[0].n;
    assert.equal(n, 1);
  });
  test('seed-admin refuses a short password', async () => {
    await db.query(`update staff_users set role = 'management' where login = 'dodla.admin'`);
    await assert.rejects(seedAdmin(db, 'x.admin', 'X', 'short', quiet), /at least 12/);
    await db.query(`update staff_users set role = 'admin' where login = 'dodla.admin'`);
  });
  test('passwords are stored hashed', async () => {
    const h = (await db.query(`select password_hash from staff_users where login = 'dodla.admin'`)).rows[0].password_hash;
    assert.match(h, /^\$2[aby]\$12\$/);
    assert.ok(!h.includes(ADMIN_PW));
  });
});

describe('staff sign-in', () => {
  test('admin signs in and /me returns the role', async () => {
    const r = await login({ kind: 'staff', login: 'Dodla.Admin', password: ADMIN_PW, device: 'phone' });
    assert.equal(r.statusCode, 200);
    const { token, expiresAt } = r.json();
    assert.equal(expiresAt, null, 'phone sessions do not expire');
    const m = await me(token);
    assert.equal(m.statusCode, 200);
    assert.deepEqual(m.json(), { kind: 'staff', id: m.json().id, name: 'Dodla Admin', login: 'dodla.admin', role: 'admin' });
  });
  test('wrong password and unknown user get the same answer', async () => {
    const a = await login({ kind: 'staff', login: 'dodla.admin', password: 'nope', device: 'phone' });
    const b = await login({ kind: 'staff', login: 'nobody', password: 'nope', device: 'phone' });
    assert.equal(a.statusCode, 401); assert.equal(b.statusCode, 401);
    assert.equal(a.json().error, b.json().error);
  });
  test('deactivated staff cannot sign in', async () => {
    const r = await login({ kind: 'staff', login: 'old.staff', password: 'whatever-123', device: 'phone' });
    assert.equal(r.statusCode, 403);
  });
  test('computer sessions end at the next midnight IST', async () => {
    const r = await login({ kind: 'staff', login: 'dodla.admin', password: ADMIN_PW, device: 'computer' });
    const exp = new Date(r.json().expiresAt);
    assert.equal(exp.toISOString(), nextMidnightIST().toISOString());
    // 18:30 UTC is midnight in India
    assert.equal(exp.getUTCHours(), 18); assert.equal(exp.getUTCMinutes(), 30);
  });
  test('an expired session is refused', async () => {
    const { token } = (await login({ kind: 'staff', login: 'dodla.admin', password: ADMIN_PW, device: 'computer' })).json();
    await db.query(`update sessions set expires_at = now() - interval '1 second' where device = 'computer'`);
    assert.equal((await me(token)).statusCode, 401);
  });
  test('deactivating a user ends their existing sessions', async () => {
    await db.query(`update staff_users set active = true where login = 'old.staff'`);
    const { token } = (await login({ kind: 'staff', login: 'old.staff', password: 'whatever-123', device: 'phone' })).json();
    assert.equal((await me(token)).statusCode, 200);
    await db.query(`update staff_users set active = false where login = 'old.staff'`);
    assert.equal((await me(token)).statusCode, 401);
  });
});

describe('supplier sign-in', () => {
  test('by user ID', async () => {
    const r = await login({ kind: 'supplier', login: 'test.traders', password: 'supplier-pw-1', device: 'phone' });
    assert.equal(r.statusCode, 200);
    const m = (await me(r.json().token)).json();
    assert.equal(m.kind, 'supplier'); assert.equal(m.status, 'Active'); assert.equal(m.role, undefined);
  });
  test('by mobile number, with spaces or +91', async () => {
    for (const id of ['98765 43210', '+91 98765 43210']) {
      const r = await login({ kind: 'supplier', login: id, password: 'supplier-pw-1', device: 'phone' });
      assert.equal(r.statusCode, 200, id);
    }
  });
  test('a supplier without a password cannot sign in', async () => {
    const r = await login({ kind: 'supplier', login: 'nopass.co', password: 'anything', device: 'phone' });
    assert.equal(r.statusCode, 401);
  });
  test('a supplier password does not open the staff side', async () => {
    const r = await login({ kind: 'staff', login: 'test.traders', password: 'supplier-pw-1', device: 'phone' });
    assert.equal(r.statusCode, 401);
  });
});

describe('sessions', () => {
  test('/me without a token is 401', async () => {
    assert.equal((await app.inject({ method: 'GET', url: '/me' })).statusCode, 401);
  });
  test('sign out revokes the token', async () => {
    const { token } = (await login({ kind: 'staff', login: 'dodla.admin', password: ADMIN_PW, device: 'phone' })).json();
    const out = await app.inject({ method: 'POST', url: '/auth/logout', headers: { authorization: `Bearer ${token}` } });
    assert.equal(out.statusCode, 204);
    assert.equal((await me(token)).statusCode, 401);
  });
  test('tokens are not stored in the database', async () => {
    const { token } = (await login({ kind: 'staff', login: 'dodla.admin', password: ADMIN_PW, device: 'phone' })).json();
    const n = (await db.query('select count(*)::int n from sessions where token_hash = $1', [token])).rows[0].n;
    assert.equal(n, 0);
  });
  test('repeated sign-in attempts are rate limited', async () => {
    const strict = await buildApp(db, { loginLimitPerMinute: 3 });
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await strict.inject({ method: 'POST', url: '/auth/login', payload: { kind: 'staff', login: 'dodla.admin', password: 'guess' + i } })).statusCode);
    await strict.close();
    assert.deepEqual(codes, [401, 401, 401, 429]);
  });
  test('health reports the database is reachable', async () => {
    const r = await app.inject({ method: 'GET', url: '/health' });
    assert.equal(r.statusCode, 200); assert.equal(r.json().ok, true);
  });
});
