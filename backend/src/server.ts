import { buildApp } from './app.js';
import { config } from './config.js';
import { createPool } from './db.js';

const db = createPool();
const app = await buildApp(db, { logger: true });
await app.listen({ port: config.port, host: config.host });

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, async () => { await app.close(); await db.end(); process.exit(0); });
}
