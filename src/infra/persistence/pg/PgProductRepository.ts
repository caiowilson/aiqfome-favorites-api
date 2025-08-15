import { getPool } from './connection';

export interface ProductListOptions {
  offset: number;
  limit: number;
  search?: string;
  category?: string;
}

export class PgProductRepository {
  /**
   * List products with server-side filtering and pagination.
   * Expects a table `products` populated via a sync job.
   */
  async list({ offset, limit, search, category }: ProductListOptions) {
    const clauses: string[] = [];
    const params: any[] = [];
    let idx = 1;
    if (search) {
      clauses.push(`LOWER(title) LIKE $${idx++}`);
      params.push(`%${search.toLowerCase()}%`);
    }
    if (category) {
      clauses.push(`category = $${idx++}`);
      params.push(category);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const pool = getPool();
    const listSql = `SELECT id, title, image, price, category, rating FROM products ${where} ORDER BY id ASC LIMIT $${idx++} OFFSET $${idx++}`;
    const countSql = `SELECT COUNT(1) AS count FROM products ${where}`;
    const listParams = [...params, limit, offset];
    const [{ rows }, { rows: countRows }] = await Promise.all([
      pool.query(listSql, listParams),
      pool.query(countSql, params)
    ]);
    return { rows, total: Number(countRows[0].count) };
  }
}
