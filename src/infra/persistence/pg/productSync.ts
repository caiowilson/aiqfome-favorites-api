import { listProducts } from '../../external/FakeStoreService';
import { getPool } from './connection';

/**
 * Sync products from the FakeStore API into the local products table.
 * Idempotent via UPSERT on primary key (id).
 */
export async function syncProductsFromFakeStore() {
  const pool = getPool();
  const products = await listProducts();
  if (!Array.isArray(products)) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const p of products) {
      await client.query(
        `INSERT INTO products (id, title, image, price, category, rating)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (id) DO UPDATE SET
           title=EXCLUDED.title,
           image=EXCLUDED.image,
           price=EXCLUDED.price,
           category=EXCLUDED.category,
           rating=EXCLUDED.rating`,
        [p.id, p.title, p.image, p.price, p.category || null, p.rating || null]
      );
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
