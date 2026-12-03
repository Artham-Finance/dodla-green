import crypto from 'node:crypto';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db.js';
import { requireAuth } from '../auth.js';
import { staffOnly } from '../perm.js';

const bad = (reply: FastifyReply, code: number, error: string) => reply.code(code).send({ error });
const newId = () => 'x' + crypto.randomBytes(5).toString('hex');
const Name = z.string().transform(s => s.replace(/\s+/g, ' ').trim()).pipe(z.string().min(1, 'Enter a name.').max(120));
const isDup = (e: unknown) => (e as { code?: string }).code === '23505';

// Master lists. Everyone signed in reads them (forms need them); only the
// Admin changes them. Renaming changes the name everywhere, past records
// included; turning an entry off hides it from new entries only (web app rule).
export function masterRoutes(app: FastifyInstance, db: Db) {
  const admin = staffOnly(db, 'master');

  app.get('/masters', { preHandler: requireAuth(db) }, async req => {
    const staff = req.principal!.kind === 'staff';
    const [m, c, b] = await Promise.all([
      db.query(`select id, en, hsn, gst_pct::float as "gstPct", rate_min::float as "rateMin", rate_max::float as "rateMax", active from materials order by sort`),
      db.query(`select kind, id, en, active from categories order by kind, sort`),
      staff ? db.query(`select id, label, active from bank_accounts order by id`) : Promise.resolve({ rows: [] as any[] }),
    ]);
    return {
      materials: m.rows,
      farmCategories: c.rows.filter(r => r.kind === 'farm').map(({ kind, ...r }) => r),
      supplierCategories: c.rows.filter(r => r.kind === 'supplier').map(({ kind, ...r }) => r),
      // Dodla's own bank accounts are not shown to suppliers
      bankAccounts: staff ? b.rows.map(r => ({ ...r, id: Number(r.id) })) : undefined,
    };
  });

  // ── materials ──
  const Mat = z.object({
    en: Name, hsn: z.string().trim().max(12).default(''),
    gstPct: z.number().min(0).max(28).default(0), rateMin: z.number().min(0).default(0), rateMax: z.number().min(0).default(0),
  });
  app.post('/masters/materials', { preHandler: admin }, async (req, reply) => {
    const p = Mat.safeParse(req.body);
    if (!p.success) return bad(reply, 400, p.error.issues[0].message);
    try {
      const r = (await db.query(
        `insert into materials (id, en, hsn, gst_pct, rate_min, rate_max) values ($1, $2, $3, $4, $5, $6) returning id, en, active`,
        [newId(), p.data.en, p.data.hsn, p.data.gstPct, p.data.rateMin, p.data.rateMax])).rows[0];
      return reply.code(201).send(r);
    } catch (e) { if (isDup(e)) return bad(reply, 409, `${p.data.en} is already in this list.`); throw e; }
  });

  // ── categories ──
  const Kind = z.object({ kind: z.enum(['farm', 'supplier']) });
  app.post('/masters/categories/:kind', { preHandler: admin }, async (req, reply) => {
    const k = Kind.safeParse(req.params), p = z.object({ en: Name }).safeParse(req.body);
    if (!k.success) return bad(reply, 404, 'Unknown list.');
    if (!p.success) return bad(reply, 400, p.error.issues[0].message);
    try {
      const r = (await db.query(`insert into categories (kind, id, en) values ($1, $2, $3) returning id, en, active`, [k.data.kind, newId(), p.data.en])).rows[0];
      return reply.code(201).send(r);
    } catch (e) { if (isDup(e)) return bad(reply, 409, `${p.data.en} is already in this list.`); throw e; }
  });

  // ── bank accounts ──
  const Bank = z.object({ label: Name });
  app.post('/masters/bank-accounts', { preHandler: admin }, async (req, reply) => {
    const p = Bank.safeParse(req.body);
    if (!p.success) return bad(reply, 400, 'Enter the account name.');
    try {
      const r = (await db.query(`insert into bank_accounts (label) values ($1) returning id, label, active`, [p.data.label])).rows[0];
      return reply.code(201).send({ ...r, id: Number(r.id) });
    } catch (e) { if (isDup(e)) return bad(reply, 409, `${p.data.label} is already added.`); throw e; }
  });

  // ── rename / turn on or off (one route per list) ──
  const Edit = z.object({ en: Name.optional(), label: Name.optional(), active: z.boolean().optional() });
  const TABLES = {
    materials: { sql: 'materials', name: 'en', key: 'id = $1' },
    'categories/farm': { sql: 'categories', name: 'en', key: `kind = 'farm' and id = $1` },
    'categories/supplier': { sql: 'categories', name: 'en', key: `kind = 'supplier' and id = $1` },
    'bank-accounts': { sql: 'bank_accounts', name: 'label', key: 'id::text = $1' },
  } as const;
  for (const [path, t] of Object.entries(TABLES)) {
    app.patch(`/masters/${path}/:id`, { preHandler: admin }, async (req, reply) => {
      const id = String((req.params as { id: string }).id);
      const p = Edit.safeParse(req.body);
      if (!p.success) return bad(reply, 400, p.error.issues[0].message);
      const name = t.name === 'en' ? p.data.en : p.data.label;
      try {
        const r = (await db.query(
          `update ${t.sql} set ${t.name} = coalesce($2, ${t.name}), active = coalesce($3, active) where ${t.key} returning *`,
          [id, name ?? null, p.data.active ?? null])).rows[0];
        if (!r) return bad(reply, 404, 'Not found.');
        return { id: t.sql === 'bank_accounts' ? Number(r.id) : r.id, [t.name]: r[t.name], active: r.active };
      } catch (e) { if (isDup(e)) return bad(reply, 409, `${name} is already in this list.`); throw e; }
    });
  }
}
