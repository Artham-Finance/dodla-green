// Creates the first Admin if no Admin exists yet. Create-only: it never
// changes an existing account, so it is safe to run on every deploy.
//   ADMIN_LOGIN (default dodla.admin), ADMIN_NAME, ADMIN_PASSWORD (required)
import { createPool, type Db } from './db.js';
import { hashPassword } from './auth.js';

export async function seedAdmin(db: Db, login: string, name: string, password: string | undefined, log = console.log) {
  const has = (await db.query(`select 1 from staff_users where role = 'admin' limit 1`)).rowCount;
  if (has) { log('an Admin already exists, nothing to do'); return false; }
  if (!password || password.length < 12) throw new Error('ADMIN_PASSWORD (at least 12 characters) is required to create the first Admin');
  await db.query(
    `insert into staff_users (name, login, role, password_hash) values ($1, $2, 'admin', $3)`,
    [name, login, await hashPassword(password)],
  );
  log(`created Admin ${login}`);
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const db = createPool();
  seedAdmin(db, process.env.ADMIN_LOGIN ?? 'dodla.admin', process.env.ADMIN_NAME ?? 'Dodla Admin', process.env.ADMIN_PASSWORD)
    .then(() => db.end()).catch(e => { console.error(e.message); process.exit(1); });
}
