import fs from 'fs';
import path from 'path';
import { getPool } from './connection';

/**
 * Simple migration runner: applies all .sql files in the migrations directory
 * in lexical order inside a single transaction. Idempotent CREATE IF NOT EXISTS
 * statements keep reruns safe.
 */
export async function runMigrations() {
  const dir = path.join(process.cwd(), 'migrations');
  if (!fs.existsSync(dir)) return;
  const files = fs
    .readdirSync(dir)
    .filter((f) => /\.sql$/i.test(f))
    .sort();
  if (!files.length) return;
  const conn = await getPool().connect();
  try {
    await conn.query('BEGIN');
    for (const f of files) {
      const sql = fs.readFileSync(path.join(dir, f), 'utf8');
      await conn.query(sql);
    }
    await conn.query('COMMIT');
  } catch (e) {
    await conn.query('ROLLBACK');
    throw e;
  } finally {
    conn.release();
  }
}
