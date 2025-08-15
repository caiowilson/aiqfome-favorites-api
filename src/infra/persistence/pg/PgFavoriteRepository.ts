import { FavoriteRepository } from '../../../domain/interfaces/FavoriteRepository';
import { Favorite, ProductRatingSnapshot } from '../../../domain/entities/Favorite';
import { getPool } from './connection';

export class PgFavoriteRepository implements FavoriteRepository {
  async addFavorite(fav: Favorite): Promise<void> {
    await getPool().query(
      `INSERT INTO favorites (id,client_id,product_id,product_title,product_image,product_price,product_rating,created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        fav.id,
        fav.clientId,
        fav.productId,
        fav.productTitle,
        fav.productImage,
        fav.productPrice,
        fav.productRating,
        fav.createdAt
      ]
    );
  }
  async removeFavorite(clientId: string, productId: number): Promise<void> {
    await getPool().query(`DELETE FROM favorites WHERE client_id=$1 AND product_id=$2`, [
      clientId,
      productId
    ]);
  }
  async getFavoritesByClient(clientId: string): Promise<Favorite[]> {
    const { rows } = await getPool().query(
      `SELECT * FROM favorites WHERE client_id=$1 ORDER BY created_at DESC`,
      [clientId]
    );
    return rows.map(this.map);
  }
  async findFavorite(clientId: string, productId: number): Promise<Favorite | null> {
    const { rows } = await getPool().query(
      `SELECT * FROM favorites WHERE client_id=$1 AND product_id=$2 LIMIT 1`,
      [clientId, productId]
    );
    if (!rows[0]) return null;
    return this.map(rows[0]);
  }
  async findPageByClient(
    clientId: string,
    offset: number,
    limit: number
  ): Promise<{ rows: Favorite[]; total: number }> {
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT * FROM favorites WHERE client_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [clientId, limit, offset]
    );
    const { rows: countRows } = await pool.query(
      `SELECT COUNT(1) AS count FROM favorites WHERE client_id=$1`,
      [clientId]
    );
    return { rows: rows.map(this.map), total: Number(countRows[0].count) };
  }
  private map(row: any): Favorite {
    return {
      id: row.id,
      clientId: row.client_id,
      productId: row.product_id,
      productTitle: row.product_title,
      productImage: row.product_image,
      productPrice: Number(row.product_price),
      productRating: row.product_rating as ProductRatingSnapshot,
      createdAt: row.created_at
    };
  }
}
