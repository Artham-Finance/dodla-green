import fs from 'node:fs';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db.js';
import { createSession, hashPassword, requireAuth, type Principal } from '../auth.js';
import { can, staffOnly, supplierOnly } from '../perm.js';
import { firstIssue, Password, SupplierForm, type SupplierFormT } from '../validate.js';
import { ALLOWED_MIME, MAX_UPLOAD_BYTES, newStoredName, saveFile, storedPath } from '../storage.js';

export const DOC_TYPES = ['GST certificate', 'PAN card', 'Cancelled cheque or ID proof', 'Bank proof'] as const;
type Status = 'Pending' | 'Active' | 'Rejected' | 'Suspended';

const bad = (reply: FastifyReply, code: number, error: string) => reply.code(code).send({ error });

// ── views ──────────────────────────────────────────────────────────────────
function view(r: Record<string, any>) {
  return {
    id: Number(r.id), code: r.code, name: r.name, tradeName: r.trade_name, contact: r.contact,
    mobile: r.mobile, address: r.address, city: r.city, district: r.district, state: r.state,
    gstin: r.gstin, pan: r.pan, status: r.status as Status, login: r.login,
    canSignIn: r.password_hash != null,
    bank: { name: r.bank_name, acctLast4: r.bank_acct_last4, ifsc: r.bank_ifsc, holder: r.bank_holder },
    selfRegistered: r.self_registered, joinedAt: r.created_at,
  };
}
const SELECT = `select s.* from suppliers s`;

async function details(db: Db, id: number, withDocs: boolean) {
  const r = (await db.query(`${SELECT} where s.id = $1`, [id])).rows[0];
  if (!r) return null;
  const history = (await db.query(
    `select status, by_name as "by", note, at from supplier_status_history where supplier_id = $1 order by at, id`, [id])).rows;
  const documents = withDocs
    ? (await db.query(`select id, type, mime, size_bytes as "sizeBytes", created_at as "uploadedAt" from supplier_documents where supplier_id = $1 order by id`, [id]))
        .rows.map(d => ({ ...d, id: Number(d.id) }))
    : null; // Accounts cannot see KYC documents
  return { ...view(r), history, documents };
}

async function loginTaken(db: Db, login: string) {
  return (await db.query(
    `select 1 from staff_users where lower(login) = $1 union all select 1 from suppliers where lower(login) = $1 limit 1`, [login])).rowCount! > 0;
}

// Creates a supplier from the registration form. Dodla-registered suppliers
// are approved at once; self-registered ones wait for approval.
async function createSupplier(db: Db, f: SupplierFormT, by: Principal | null) {
  const byDodla = !!by;
  if ((await db.query('select 1 from suppliers where mobile = $1', [f.mobile])).rowCount) return { error: 'This mobile number is already registered as a master supplier.' };
  if (f.gstin && (await db.query('select 1 from suppliers where gstin = $1', [f.gstin])).rowCount) return { error: 'This GSTIN is already registered.' };
  if (await loginTaken(db, f.login)) return { error: 'This user ID is already taken.' };
  const hash = await hashPassword(f.password);
  const client = await db.connect();
  try {
    await client.query('begin');
    const r = (await client.query(
      `insert into suppliers (code, name, trade_name, contact, mobile, address, city, district, state, gstin, pan,
         bank_name, bank_acct_last4, bank_ifsc, bank_holder, status, login, password_hash, self_registered)
       values ('MS-' || nextval('supplier_code_seq'), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
       returning id`,
      [f.name, f.tradeName ?? f.name, f.contact, f.mobile, f.address, f.city, f.district, f.state, f.gstin, f.pan,
       f.bankName, f.bankAccount?.slice(-4), f.bankIfsc, f.bankHolder ?? f.name, byDodla ? 'Active' : 'Pending', f.login, hash, !byDodla])).rows[0];
    const id = Number(r.id);
    await client.query(
      `insert into supplier_status_history (supplier_id, status, by_staff_id, by_name, note) values ($1, 'Submitted', $2, $3, $4)`,
      [id, by?.id ?? null, by?.name ?? f.contact, byDodla ? 'Registered by Dodla' : 'Registered in the app']);
    if (byDodla) await client.query(
      `insert into supplier_status_history (supplier_id, status, by_staff_id, by_name, note) values ($1, 'Approved', $2, $3, '')`, [id, by!.id, by!.name]);
    await client.query('commit');
    return { id };
  } catch (e) {
    await client.query('rollback');
    if ((e as { code?: string }).code === '23505') return { error: 'This supplier is already registered (mobile number, GSTIN or user ID).' };
    throw e;
  } finally { client.release(); }
}

// Allowed decisions, and what the history calls them.
const TRANSITIONS: Record<Status, Partial<Record<Status, string>>> = {
  Pending: { Active: 'Approved', Rejected: 'Rejected' },
  Active: { Suspended: 'Suspended' },
  Suspended: { Active: 'Reactivated' },
  Rejected: {},
};

// Magic bytes, so a renamed file is not accepted as an image or a PDF.
function sniff(buf: Buffer): string | null {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (buf.subarray(4, 8).toString('latin1') === 'ftyp' && /^(heic|heix|mif1|msf1|heis|hevc)$/.test(buf.subarray(8, 12).toString('latin1'))) return 'image/heic';
  return null;
}

// registerLimit: self-registrations per IP per minute.
export function supplierRoutes(app: FastifyInstance, db: Db, registerLimit: number) {
  // ── self-registration (public) ───────────────────────────────────────────
  app.post('/suppliers/register', { config: { rateLimit: { max: registerLimit, timeWindow: '1 minute' } } }, async (req, reply) => {
    const p = SupplierForm.safeParse(req.body);
    if (!p.success) return bad(reply, 400, firstIssue(p.error));
    const r = await createSupplier(db, p.data, null);
    if ('error' in r) return bad(reply, 409, r.error!);
    const device = (req.body as { device?: string })?.device === 'computer' ? 'computer' : 'phone';
    const session = await createSession(db, 'supplier', r.id, device);
    return reply.code(201).send({ ...session, supplier: await details(db, r.id, true) });
  });

  // ── the signed-in supplier's own record ──────────────────────────────────
  app.get('/me/supplier', { preHandler: supplierOnly(db) }, async req => details(db, req.principal!.id, true));

  // ── staff: list, detail, register ────────────────────────────────────────
  const ListQ = z.object({ status: z.enum(['Pending', 'Active', 'Rejected', 'Suspended']).optional(), q: z.string().trim().max(100).optional() });
  app.get('/suppliers', { preHandler: staffOnly(db) }, async (req, reply) => {
    const p = ListQ.safeParse(req.query);
    if (!p.success) return bad(reply, 400, 'Unknown filter.');
    const { status, q } = p.data;
    const rows = (await db.query(
      `${SELECT} where ($1::text is null or s.status = $1)
         and ($2::text is null or s.name ilike '%' || $2 || '%' or s.code ilike '%' || $2 || '%' or s.mobile like '%' || $2 || '%' or s.district ilike '%' || $2 || '%')
       order by case s.status when 'Pending' then 0 when 'Active' then 1 when 'Suspended' then 2 else 3 end, s.name`,
      [status ?? null, q || null])).rows;
    return rows.map(view);
  });

  app.get('/overview/counts', { preHandler: staffOnly(db) }, async () => {
    const rows = (await db.query(`select status, count(*)::int n from suppliers group by status`)).rows;
    const by = Object.fromEntries(rows.map(r => [r.status, r.n]));
    return { pending: by.Pending ?? 0, active: by.Active ?? 0, suspended: by.Suspended ?? 0, rejected: by.Rejected ?? 0 };
  });

  const IdP = z.object({ id: z.coerce.number().int().positive() });
  app.get('/suppliers/:id', { preHandler: staffOnly(db) }, async (req, reply) => {
    const p = IdP.safeParse(req.params);
    const d = p.success ? await details(db, p.data.id, can(req.principal, 'docs')) : null;
    return d ?? bad(reply, 404, 'Supplier not found.');
  });

  app.post('/suppliers', { preHandler: staffOnly(db, 'decide') }, async (req, reply) => {
    const p = SupplierForm.safeParse(req.body);
    if (!p.success) return bad(reply, 400, firstIssue(p.error));
    const r = await createSupplier(db, p.data, req.principal!);
    if ('error' in r) return bad(reply, 409, r.error!);
    return reply.code(201).send(await details(db, r.id, can(req.principal, 'docs')));
  });

  // ── decisions ────────────────────────────────────────────────────────────
  const Decision = z.object({ status: z.enum(['Active', 'Rejected', 'Suspended']), note: z.string().trim().max(1000).default('') });
  app.post('/suppliers/:id/status', { preHandler: staffOnly(db, 'decide') }, async (req, reply) => {
    const ip = IdP.safeParse(req.params), p = Decision.safeParse(req.body);
    if (!ip.success || !p.success) return bad(reply, 400, 'Choose a decision.');
    const { status, note } = p.data;
    const client = await db.connect();
    try {
      await client.query('begin');
      const cur = (await client.query('select status from suppliers where id = $1 for update', [ip.data.id])).rows[0];
      if (!cur) { await client.query('rollback'); return bad(reply, 404, 'Supplier not found.'); }
      const label = TRANSITIONS[cur.status as Status][status];
      if (!label) { await client.query('rollback'); return bad(reply, 409, `A ${cur.status.toLowerCase()} supplier cannot be changed to ${status === 'Active' ? 'active' : status.toLowerCase()}.`); }
      // Only approving a new registration may go without a note (web app rule).
      if (!(cur.status === 'Pending' && status === 'Active') && !note) { await client.query('rollback'); return bad(reply, 400, 'Add a note. It is kept in the supplier’s history.'); }
      await client.query('update suppliers set status = $2, updated_at = now() where id = $1', [ip.data.id, status]);
      await client.query(
        `insert into supplier_status_history (supplier_id, status, by_staff_id, by_name, note) values ($1, $2, $3, $4, $5)`,
        [ip.data.id, label, req.principal!.id, req.principal!.name, note]);
      await client.query('commit');
    } catch (e) { await client.query('rollback'); throw e; } finally { client.release(); }
    return details(db, ip.data.id, can(req.principal, 'docs'));
  });

  app.post('/suppliers/:id/password', { preHandler: staffOnly(db, 'master') }, async (req, reply) => {
    const ip = IdP.safeParse(req.params), p = Password.safeParse(req.body);
    if (!ip.success) return bad(reply, 404, 'Supplier not found.');
    if (!p.success) return bad(reply, 400, firstIssue(p.error));
    const r = await db.query('update suppliers set password_hash = $2, updated_at = now() where id = $1', [ip.data.id, await hashPassword(p.data.password)]);
    if (!r.rowCount) return bad(reply, 404, 'Supplier not found.');
    // the old password may be known to someone else: end every session
    await db.query(`delete from sessions where kind = 'supplier' and subject_id = $1`, [ip.data.id]);
    return reply.code(204).send();
  });

  // ── documents ────────────────────────────────────────────────────────────
  // Upload: the supplier for itself (while not rejected), or staff who can
  // register suppliers. Multipart, one file, ?type=<document type>.
  const DocQ = z.object({ type: z.enum(DOC_TYPES) });
  app.post('/suppliers/:id/documents', { preHandler: requireAuth(db) }, async (req, reply) => {
    const ip = IdP.safeParse(req.params), q = DocQ.safeParse(req.query);
    if (!ip.success) return bad(reply, 404, 'Supplier not found.');
    if (!q.success) return bad(reply, 400, 'Choose the document type.');
    const me = req.principal!, sid = ip.data.id;
    const sup = (await db.query('select status from suppliers where id = $1', [sid])).rows[0];
    if (!sup) return bad(reply, 404, 'Supplier not found.');
    const own = me.kind === 'supplier' && me.id === sid;
    if (!(own && sup.status !== 'Rejected') && !can(me, 'decide')) return bad(reply, 403, 'You cannot add documents for this supplier.');
    let file;
    try { file = await req.file({ limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }); } catch { file = undefined; }
    if (!file) return bad(reply, 400, 'Attach a photo or PDF.');
    const buf = await file.toBuffer().catch(() => null);
    if (!buf || file.file.truncated) return bad(reply, 413, 'The file is larger than 10 MB.');
    const mime = sniff(buf);
    if (!mime || !ALLOWED_MIME[mime]) return bad(reply, 415, 'Use a photo (JPEG, PNG, HEIC) or a PDF.');
    const name = newStoredName(mime);
    await saveFile(name, buf);
    const d = (await db.query(
      `insert into supplier_documents (supplier_id, type, stored_name, original_name, mime, size_bytes, uploaded_by_kind, uploaded_by_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8) returning id, type, mime, size_bytes as "sizeBytes", created_at as "uploadedAt"`,
      [sid, q.data.type, name, file.filename?.slice(0, 200) ?? null, mime, buf.length, me.kind, me.id])).rows[0];
    return reply.code(201).send({ ...d, id: Number(d.id) });
  });

  // Download: the owning supplier, or staff allowed to see documents.
  app.get('/documents/:id', { preHandler: requireAuth(db) }, async (req, reply) => {
    const ip = IdP.safeParse(req.params);
    const d = ip.success ? (await db.query('select supplier_id, stored_name, mime from supplier_documents where id = $1', [ip.data.id])).rows[0] : null;
    const me = req.principal!;
    // same answer for "missing" and "not yours", so ids cannot be probed
    if (!d || !((me.kind === 'supplier' && me.id === Number(d.supplier_id)) || can(me, 'docs'))) return bad(reply, 404, 'Document not found.');
    reply.header('content-type', d.mime).header('cache-control', 'private, no-store').header('x-content-type-options', 'nosniff');
    return reply.send(fs.createReadStream(storedPath(d.stored_name)));
  });
}
