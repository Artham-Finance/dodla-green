import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';
import { config } from './config.js';

// DATE columns come back as 'YYYY-MM-DD' strings (no time-zone shifts), and
// NUMERIC as JavaScript numbers. Amounts are stored as numeric(14,2): exact in
// the database, and well within a double's exact range for rupees and paise.
pg.types.setTypeParser(1082, (v: string) => v);
pg.types.setTypeParser(1700, (v: string) => Number(v));

export type Db = pg.Pool;
export type Tx = pg.PoolClient;

// Who is acting, for the audit trail (migration 006). Each request runs in its
// own store (app.ts); signing in fills in the actor (auth.ts).
export interface Actor { kind: 'staff' | 'supplier' | 'supplier_user'; id: number; login: string; name: string }
export const actorStore = new AsyncLocalStorage<{ actor?: Actor }>();

// A pool whose connections always carry the current actor in `app.actor`,
// which the database's audit triggers read. It is set (or cleared) whenever a
// connection is taken from the pool, and only sent when it differs from what
// that connection already holds (and always on its first use), so no request
// can inherit another's actor.
export function createPool(url = config.databaseUrl): Db {
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  const held = new WeakMap<pg.PoolClient, string>();
  const connect = async () => {
    const c = await pool.connect();
    const a = actorStore.getStore()?.actor, want = a ? JSON.stringify(a) : '';
    // always on a connection's first use, then only when it changes
    if (held.get(c) !== want) {
      try { await c.query("select set_config('app.actor', $1, false)", [want]); } catch (e) { c.release(e as Error); throw e; }
      held.set(c, want);
    }
    return c;
  };
  const query = async (...args: unknown[]) => {
    const c = await connect();
    try { return await (c.query as (...a: unknown[]) => Promise<unknown>)(...args); } finally { c.release(); }
  };
  return new Proxy(pool, {
    get(t, p) {
      if (p === 'connect') return connect;
      if (p === 'query') return query;
      const v = Reflect.get(t, p, t);
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });
}

// Runs fn in a transaction; rolls back on any error.
export async function tx<T>(db: Db, fn: (c: Tx) => Promise<T>): Promise<T> {
  const c = await db.connect();
  try {
    await c.query('begin');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}
