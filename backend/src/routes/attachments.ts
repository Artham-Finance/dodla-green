// Photos and PDFs attached to records: a farmer's passbook, a supply bill, an
// invoice copy, an own-expense bill, payment proofs. Same file checks as KYC
// documents (storage.ts).
import fs from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db.js';
import { requireAuth } from '../auth.js';
import { fail } from '../http.js';
import { can } from '../perm.js';
import { ALLOWED_MIME, MAX_UPLOAD_BYTES, newStoredName, saveFile, sniff, storedPath } from '../storage.js';

const OWNER = {
  farmer: 'farmers', advance: 'farmer_advances', payment: 'farmer_payments', purchase: 'purchases',
  own_expense: 'own_expenses', invoice: 'invoices', supplier_repayment: 'supplier_repayments', fund: 'funds',
} as const;
type OwnerType = keyof typeof OWNER;
const STAFF_ADDS: OwnerType[] = ['fund', 'invoice', 'supplier_repayment'];

export function attachmentRoutes(app: FastifyInstance, db: Db) {
  const signedIn = requireAuth(db);
  const P = z.object({ ownerType: z.enum(Object.keys(OWNER) as [OwnerType, ...OwnerType[]]), ownerId: z.coerce.number().int().positive() });

  async function owningSupplier(type: OwnerType, id: number): Promise<number | null> {
    const r = (await db.query(`select supplier_id from ${OWNER[type]} where id = $1`, [id])).rows[0];
    return r ? Number(r.supplier_id) : null;
  }

  app.post('/attachments/:ownerType/:ownerId', { preHandler: signedIn }, async (req, reply) => {
    const p = P.safeParse(req.params);
    if (!p.success) fail(404, 'Record not found.');
    const { ownerType, ownerId } = p.data, me = req.principal!;
    const sid = await owningSupplier(ownerType, ownerId);
    if (sid === null || (me.kind === 'supplier' && me.id !== sid)) fail(404, 'Record not found.');
    // suppliers attach to their own records (not to Dodla's fund entries);
    // staff who pay or decide attach proofs to funds, invoices and repayments
    if (me.kind === 'supplier' ? ownerType === 'fund' : !(STAFF_ADDS.includes(ownerType) && (can(me, 'pay') || can(me, 'decide')))) fail(403, 'You cannot attach files to this record.');
    let file;
    try { file = await req.file({ limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }); } catch { file = undefined; }
    if (!file) fail(400, 'Attach a photo or PDF.');
    const buf = await file.toBuffer().catch(() => null);
    if (!buf || file.file.truncated) fail(413, 'The file is larger than 10 MB.');
    const mime = sniff(buf);
    if (!mime || !ALLOWED_MIME[mime]) fail(415, 'Use a photo (JPEG, PNG, HEIC) or a PDF.');
    const name = newStoredName(mime);
    await saveFile(name, buf);
    const a = (await db.query(
      `insert into attachments (owner_type, owner_id, supplier_id, stored_name, mime, size_bytes, uploaded_by_kind, uploaded_by_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8) returning id, mime, size_bytes as "sizeBytes", created_at as "uploadedAt"`,
      [ownerType, ownerId, sid, name, mime, buf.length, me.owner === false ? 'supplier_user' : me.kind, me.userId ?? me.id])).rows[0];
    return reply.code(201).send({ ...a, id: Number(a.id) });
  });

  app.get('/attachments/:ownerType/:ownerId', { preHandler: signedIn }, async req => {
    const p = P.safeParse(req.params);
    if (!p.success) fail(404, 'Record not found.');
    const sid = await owningSupplier(p.data.ownerType, p.data.ownerId), me = req.principal!;
    if (sid === null || (me.kind === 'supplier' && me.id !== sid)) fail(404, 'Record not found.');
    const rows = (await db.query(`select id, mime, size_bytes as "sizeBytes", created_at as "uploadedAt" from attachments where owner_type = $1 and owner_id = $2 order by id`, [p.data.ownerType, p.data.ownerId])).rows;
    return rows.map(r => ({ ...r, id: Number(r.id) }));
  });

  // The owning supplier, or any Dodla staff member (proofs are needed to pay).
  app.get('/files/:id', { preHandler: signedIn }, async (req, reply) => {
    const id = z.coerce.number().int().positive().safeParse((req.params as { id: string }).id);
    const a = id.success ? (await db.query('select supplier_id, stored_name, mime from attachments where id = $1', [id.data])).rows[0] : null;
    const me = req.principal!;
    if (!a || (me.kind === 'supplier' && me.id !== Number(a.supplier_id))) fail(404, 'File not found.');
    reply.header('content-type', a.mime).header('cache-control', 'private, no-store').header('x-content-type-options', 'nosniff');
    return reply.send(fs.createReadStream(storedPath(a.stored_name)));
  });
}
