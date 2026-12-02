// Applies migrations/NNN_*.sql in order, each in its own transaction, and
// records them in schema_migrations. Safe to run on every deploy.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool, type Db } from './db.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

export async function migrate(db: Db, log = console.log): Promise<string[]> {
  await db.query(`create table if not exists schema_migrations (
    name text primary key, applied_at timestamptz not null default now())`);
  const done = new Set((await db.query<{ name: string }>('select name from schema_migrations')).rows.map(r => r.name));
  const files = fs.readdirSync(dir).filter(f => /^\d{3}_.+\.sql$/.test(f)).sort();
  const applied: string[] = [];
  for (const f of files) {
    if (done.has(f)) continue;
    const client = await db.connect();
    try {
      await client.query('begin');
      await client.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      await client.query('insert into schema_migrations (name) values ($1)', [f]);
      await client.query('commit');
      applied.push(f);
      log(`applied ${f}`);
    } catch (e) {
      await client.query('rollback');
      throw new Error(`migration ${f} failed: ${(e as Error).message}`);
    } finally {
      client.release();
    }
  }
  if (!applied.length) log('no new migrations');
  return applied;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const db = createPool();
  migrate(db).then(() => db.end()).catch(e => { console.error(e.message); process.exit(1); });
}
