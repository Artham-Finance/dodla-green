import pg from 'pg';
import { config } from './config.js';

export type Db = pg.Pool;

export function createPool(url = config.databaseUrl): Db {
  return new pg.Pool({ connectionString: url, max: 10 });
}
