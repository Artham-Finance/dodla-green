import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { call, form, JPEG, multipart, PDF, pendingSupplier, PW, setup, signIn, staff, type Ctx } from './helpers.js';

let ctx: Ctx;
let admin: string, mgmt: string, accts: string;
before(async () => {
  ctx = await setup();
  admin = await staff(ctx, 'a.admin', 'admin');
  mgmt = await staff(ctx, 'm.mgmt', 'management');
  accts = await staff(ctx, 'c.accts', 'accounts');
});
after(async () => { await ctx.app.close(); await ctx.db.end(); });

const create = (over = {}) => call(ctx, 'POST', '/suppliers', admin, form(over));

describe('self-registration is closed', () => {
  test('there is no public registration; only signed-in Dodla staff create suppliers', async () => {
    assert.equal((await call(ctx, 'POST', '/suppliers/register', undefined, form())).statusCode, 404);
    assert.equal((await call(ctx, 'POST', '/suppliers', undefined, form())).statusCode, 401);
  });
});

describe('a registration made before 4 Dec (Pending)', () => {
  let token: string, id: number;
  before(async () => ({ token, id } = await pendingSupplier(ctx)));
  test('waits as Pending and sees their own record', async () => {
    const r = await call(ctx, 'GET', '/me/supplier', token);
    assert.equal(r.statusCode, 200);
    const b = r.json();
    assert.equal(b.id, id); assert.equal(b.code, 'MS-101'); assert.equal(b.status, 'Pending');
    assert.equal(b.mobile, '9876543210');
    assert.equal(b.bank.acctLast4, '9012', 'only the last four digits are kept');
    assert.deepEqual(b.history.map((h: any) => [h.status, h.by]), [['Submitted', 'K. Test']]);
    assert.ok(!JSON.stringify(b).includes('password'), 'no password data in the response');
  });
  test('validation messages match the web app', async () => {
    const cases: [object, RegExp][] = [
      [{ mobile: '12345' }, /10-digit mobile/],
      [{ gstin: '33ABC' }, /GSTIN should be 15/],
      [{ pan: 'ABC' }, /PAN should be 10/],
      [{ login: 'ab' }, /user ID of at least 4/],
      [{ password: 'short' }, /at least 8/],
      [{ state: 'Goa' }, /Choose the state/],
    ];
    for (const [over, msg] of cases) {
      const r = await create({ ...over, mobile: (over as any).mobile ?? '9000000001', login: (over as any).login ?? 'other.one', gstin: (over as any).gstin ?? '' });
      assert.equal(r.statusCode, 400, JSON.stringify(over)); assert.match(r.json().error, msg);
    }
  });
  test('duplicates are refused', async () => {
    assert.match((await create({ login: 'new.one' })).json().error, /mobile number is already registered/);
    assert.match((await create({ mobile: '9000000002', login: 'new.two' })).json().error, /GSTIN is already registered/);
    assert.match((await create({ mobile: '9000000003', gstin: '', login: 'test.traders' })).json().error, /already taken/);
    assert.match((await create({ mobile: '9000000004', gstin: '', login: 'a.admin' })).json().error, /already taken/, 'staff user IDs are taken too');
  });
});

describe('staff access to suppliers', () => {
  test('a supplier cannot list suppliers', async () => {
    const t = await signIn(ctx, 'supplier', 'test.traders');
    assert.equal((await call(ctx, 'GET', '/suppliers', t)).statusCode, 403);
  });
  test('all staff roles can list; Pending comes first', async () => {
    for (const t of [admin, mgmt, accts]) assert.equal((await call(ctx, 'GET', '/suppliers', t)).statusCode, 200);
    const list = (await call(ctx, 'GET', '/suppliers?status=Pending', mgmt)).json();
    assert.equal(list.length, 1); assert.equal(list[0].login, 'test.traders');
  });
  test('Accounts cannot see KYC documents', async () => {
    const id = (await call(ctx, 'GET', '/suppliers', accts)).json()[0].id;
    assert.equal((await call(ctx, 'GET', `/suppliers/${id}`, accts)).json().documents, null);
    assert.deepEqual((await call(ctx, 'GET', `/suppliers/${id}`, mgmt)).json().documents, []);
  });
});

describe('decisions', () => {
  let id: number;
  before(async () => { id = (await call(ctx, 'GET', '/suppliers?status=Pending', mgmt)).json()[0].id; });
  const decide = (t: string, status: string, note = '') => call(ctx, 'POST', `/suppliers/${id}/status`, t, { status, note });

  test('Accounts cannot decide', async () => {
    assert.equal((await decide(accts, 'Active')).statusCode, 403);
  });
  test('approving a new registration needs no note', async () => {
    const r = await decide(mgmt, 'Active');
    assert.equal(r.statusCode, 200, r.body); assert.equal(r.json().status, 'Active');
    assert.deepEqual(r.json().history.map((h: any) => h.status), ['Submitted', 'Approved']);
  });
  test('impossible changes are refused', async () => {
    assert.equal((await decide(mgmt, 'Rejected', 'x')).statusCode, 409, 'an active supplier cannot be rejected');
  });
  test('suspending needs a note, and keeps it in the history', async () => {
    assert.match((await decide(mgmt, 'Suspended')).json().error, /Add a note/);
    const r = await decide(mgmt, 'Suspended', 'GST registration lapsed');
    assert.equal(r.json().status, 'Suspended');
    const last = r.json().history.at(-1);
    assert.equal(last.status, 'Suspended'); assert.equal(last.note, 'GST registration lapsed'); assert.equal(last.by, 'm management');
  });
  test('a suspended supplier can still sign in (view-only)', async () => {
    const t = await signIn(ctx, 'supplier', 'test.traders');
    assert.equal((await call(ctx, 'GET', '/me/supplier', t)).json().status, 'Suspended');
  });
  test('reactivating needs a note and is recorded as Reactivated', async () => {
    assert.equal((await decide(admin, 'Active')).statusCode, 400);
    const r = await decide(admin, 'Active', 'Renewed certificate received');
    assert.equal(r.json().status, 'Active'); assert.equal(r.json().history.at(-1).status, 'Reactivated');
  });
  test('rejecting a registration needs a note', async () => {
    const s = await pendingSupplier(ctx, { mobile: '9000000010', gstin: '', login: 'reject.me' });
    assert.equal((await call(ctx, 'POST', `/suppliers/${s.id}/status`, mgmt, { status: 'Rejected' })).statusCode, 400);
    const r = await call(ctx, 'POST', `/suppliers/${s.id}/status`, mgmt, { status: 'Rejected', note: 'Documents do not match' });
    assert.equal(r.json().status, 'Rejected');
  });
  test('overview counts', async () => {
    const c = (await call(ctx, 'GET', '/overview/counts', accts)).json();
    assert.deepEqual(c, { pending: 0, active: 1, suspended: 0, rejected: 1, farmers: 0 });
  });
  test('a rejected registration can still be approved, with a note (web app)', async () => {
    const id = (await call(ctx, 'GET', '/suppliers?status=Rejected', mgmt)).json()[0].id;
    assert.equal((await call(ctx, 'POST', `/suppliers/${id}/status`, mgmt, { status: 'Active' })).statusCode, 400);
    assert.equal((await call(ctx, 'POST', `/suppliers/${id}/status`, accts, { status: 'Active', note: 'x' })).statusCode, 403, 'Accounts cannot decide');
    const r = await call(ctx, 'POST', `/suppliers/${id}/status`, mgmt, { status: 'Active', note: 'Corrected documents received' });
    assert.equal(r.json().status, 'Active'); assert.equal(r.json().history.at(-1).status, 'Approved');
    assert.equal((await call(ctx, 'POST', `/suppliers/${id}/status`, mgmt, { status: 'Rejected', note: 'x' })).statusCode, 409, 'an active supplier cannot be rejected');
  });
});

describe('registered by Dodla', () => {
  test('is approved at once, and only decide roles may do it', async () => {
    const body = form({ mobile: '9000000020', gstin: '', login: 'by.dodla' });
    assert.equal((await call(ctx, 'POST', '/suppliers', accts, body)).statusCode, 403);
    const r = await call(ctx, 'POST', '/suppliers', mgmt, body);
    assert.equal(r.statusCode, 201, r.body);
    assert.equal(r.json().status, 'Active');
    assert.deepEqual(r.json().history.map((h: any) => [h.status, h.note]), [['Submitted', 'Registered by Dodla'], ['Approved', '']]);
    assert.equal(r.json().selfRegistered, false);
  });
});

describe('supplier password reset', () => {
  test('Admin only; ends the supplier’s sessions', async () => {
    const id = (await call(ctx, 'GET', '/suppliers?q=by.dodla', admin)).json()[0]?.id
      ?? (await ctx.db.query(`select id from suppliers where login = 'by.dodla'`)).rows[0].id;
    const t = await signIn(ctx, 'supplier', 'by.dodla');
    assert.equal((await call(ctx, 'POST', `/suppliers/${id}/password`, mgmt, { password: 'new-password-9' })).statusCode, 403);
    assert.equal((await call(ctx, 'POST', `/suppliers/${id}/password`, admin, { password: 'short' })).statusCode, 400);
    assert.equal((await call(ctx, 'POST', `/suppliers/${id}/password`, admin, { password: 'new-password-9' })).statusCode, 204);
    assert.equal((await call(ctx, 'GET', '/me/supplier', t)).statusCode, 401, 'old session ended');
    await assert.rejects(signIn(ctx, 'supplier', 'by.dodla', PW));
    assert.ok(await signIn(ctx, 'supplier', 'by.dodla', 'new-password-9'));
  });
});

describe('documents', () => {
  let sup: string, supId: number, other: string, docId: number;
  before(async () => {
    sup = await signIn(ctx, 'supplier', 'test.traders');
    supId = (await call(ctx, 'GET', '/me/supplier', sup)).json().id;
    other = await signIn(ctx, 'supplier', 'by.dodla', 'new-password-9');
  });
  const upload = (t: string, id: number, data: Buffer, mime: string, type = 'PAN card') => {
    const m = multipart(data, 'scan', mime);
    return ctx.app.inject({ method: 'POST', url: `/suppliers/${id}/documents?type=${encodeURIComponent(type)}`, headers: { ...m.headers, authorization: `Bearer ${t}` }, payload: m.body });
  };

  test('a supplier uploads their own photo', async () => {
    const r = await upload(sup, supId, JPEG, 'image/jpeg');
    assert.equal(r.statusCode, 201, r.body);
    docId = r.json().id;
    assert.equal(r.json().mime, 'image/jpeg'); assert.equal(r.json().type, 'PAN card');
  });
  test('PDFs are accepted; the type comes from the content, not the claim', async () => {
    const r = await upload(sup, supId, PDF, 'image/jpeg', 'GST certificate');
    assert.equal(r.statusCode, 201); assert.equal(r.json().mime, 'application/pdf');
  });
  test('anything else is refused', async () => {
    assert.equal((await upload(sup, supId, Buffer.from('<script>alert(1)</script>'), 'image/png')).statusCode, 415);
    assert.equal((await upload(sup, supId, JPEG, 'image/jpeg', 'Selfie')).statusCode, 400);
  });
  test('a supplier cannot upload for another supplier; Accounts cannot either', async () => {
    assert.equal((await upload(other, supId, JPEG, 'image/jpeg')).statusCode, 403);
    assert.equal((await upload(accts, supId, JPEG, 'image/jpeg')).statusCode, 403);
    assert.equal((await upload(mgmt, supId, JPEG, 'image/jpeg', 'Bank proof')).statusCode, 201, 'Management may add documents');
  });
  test('the owner and docs roles can open a document; others get 404', async () => {
    const get = (t: string) => call(ctx, 'GET', `/documents/${docId}`, t);
    const own = await get(sup);
    assert.equal(own.statusCode, 200); assert.equal(own.headers['content-type'], 'image/jpeg');
    assert.equal(own.headers['cache-control'], 'private, no-store');
    assert.deepEqual(own.rawPayload, JPEG);
    assert.equal((await get(mgmt)).statusCode, 200);
    assert.equal((await get(admin)).statusCode, 200);
    assert.equal((await get(accts)).statusCode, 404);
    assert.equal((await get(other)).statusCode, 404);
    assert.equal((await call(ctx, 'GET', `/documents/${docId}`)).statusCode, 401);
  });
  test('the supplier record lists the documents', async () => {
    const d = (await call(ctx, 'GET', '/me/supplier', sup)).json().documents;
    assert.deepEqual(d.map((x: any) => x.type), ['PAN card', 'GST certificate', 'Bank proof']);
  });
});
