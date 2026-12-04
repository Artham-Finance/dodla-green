// Shared test setup: an empty schema per file, an app, and signed-in users.
import { createPool, type Db } from '../src/db.js';
import { migrate } from '../src/migrate.js';
import { hashPassword } from '../src/auth.js';
import { buildApp } from '../src/app.js';
import { createSupplier } from '../src/routes/suppliers.js';
import { SupplierForm } from '../src/validate.js';

export const PW = 'test-password-1';

export async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL is required (a database the tests may wipe)');
  const db = createPool(url);
  await db.query('drop schema public cascade; create schema public;');
  await migrate(db, () => {});
  const app = await buildApp(db, { loginLimitPerMinute: 10_000 });
  return { db, app };
}
export type Ctx = Awaited<ReturnType<typeof setup>>;

export async function staff(ctx: Ctx, login: string, role: 'admin' | 'management' | 'accounts') {
  await ctx.db.query(`insert into staff_users (name, login, role, password_hash) values ($1, $2, $3, $4)`,
    [login.replace(/\..*/, ' ' + role), login, role, await hashPassword(PW)]);
  return signIn(ctx, 'staff', login);
}

export async function signIn(ctx: Ctx, kind: 'staff' | 'supplier', login: string, password = PW) {
  const r = await ctx.app.inject({ method: 'POST', url: '/auth/login', payload: { kind, login, password, device: 'phone' } });
  if (r.statusCode !== 200) throw new Error(`sign-in ${login}: ${r.statusCode} ${r.body}`);
  return r.json().token as string;
}

export const auth = (token?: string) => (token ? { authorization: `Bearer ${token}` } : {});

export function call(ctx: Ctx, method: 'GET' | 'POST' | 'PATCH', url: string, token?: string, payload?: object) {
  return ctx.app.inject({ method, url, headers: auth(token), payload });
}

export const form = (over: Record<string, unknown> = {}) => ({
  name: 'Sri Test Traders', contact: 'K. Test', mobile: '98765 43210', state: 'Tamil Nadu', district: 'Erode',
  gstin: '33ABCPM4821K1Z5', pan: 'ABCPM4821K', bankName: 'Indian Bank', bankAccount: '1234 5678 9012', bankIfsc: 'IDIB000D021',
  login: 'test.traders', password: PW, ...over,
});

// A Pending (self-registered) supplier, signed in. Self-registration was
// removed from the API on 4 Dec 2026; this stands in for registrations made
// before then, which still wait in Approvals.
export async function pendingSupplier(ctx: Ctx, over: Record<string, unknown> = {}) {
  const f = form(over);
  const r = await createSupplier(ctx.db, SupplierForm.parse(f), null);
  if ('error' in r) throw new Error(r.error);
  return { id: r.id, token: await signIn(ctx, 'supplier', String(f.login)) };
}

// A multipart body with one file part.
export function multipart(data: Buffer, filename: string, mime: string) {
  const boundary = '----dodlatest' + Math.random().toString(16).slice(2);
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`),
    data,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  return { body, headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } };
}

export const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]);
export const PDF = Buffer.from('%PDF-1.4\n% test\n');

export type { Db };
