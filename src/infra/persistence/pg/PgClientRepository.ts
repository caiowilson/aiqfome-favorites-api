import { ClientRepository } from '../../../domain/interfaces/ClientRepository';
import { Client } from '../../../domain/entities/Client';
import { getPool } from './connection';
import { EmailAlreadyExistsError } from '../../../domain/errors';

export class PgClientRepository implements ClientRepository {
  async create(client: Client): Promise<void> {
    try {
      await getPool().query(
        `INSERT INTO clients (id,owner_id,name,email,password_hash,created_at,updated_at,deleted_at)
   VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          client.id,
          client.ownerId,
          client.name,
          client.email,
          client.passwordHash || null,
          client.createdAt,
          client.updatedAt,
          client.deletedAt
        ]
      );
    } catch (e: any) {
      if (e.code === '23505') throw new EmailAlreadyExistsError();
      throw e;
    }
  }
  async update(client: Client): Promise<void> {
    try {
      await getPool().query(
        `UPDATE clients SET owner_id=$2,name=$3,email=$4,password_hash=$5,updated_at=$6,deleted_at=$7 WHERE id=$1`,
        [
          client.id,
          client.ownerId,
          client.name,
          client.email,
          client.passwordHash || null,
          client.updatedAt,
          client.deletedAt
        ]
      );
    } catch (e: any) {
      if (e.code === '23505') throw new EmailAlreadyExistsError();
      throw e;
    }
  }
  async delete(id: string): Promise<void> {
    await getPool().query(`UPDATE clients SET deleted_at=NOW(), updated_at=NOW() WHERE id=$1`, [
      id
    ]);
  }
  async findById(id: string): Promise<Client | null> {
    const { rows } = await getPool().query(
      `SELECT * FROM clients WHERE id=$1 AND deleted_at IS NULL`,
      [id]
    );
    if (!rows[0]) return null;
    return this.map(rows[0]);
  }
  async findByEmail(email: string): Promise<Client | null> {
    const { rows } = await getPool().query(
      `SELECT * FROM clients WHERE email=$1 AND deleted_at IS NULL`,
      [email]
    );
    if (!rows[0]) return null;
    return this.map(rows[0]);
  }
  async findAll(): Promise<Client[]> {
    const { rows } = await getPool().query(
      `SELECT * FROM clients WHERE deleted_at IS NULL ORDER BY created_at DESC`
    );
    return rows.map(this.map);
  }
  async findPage(
    offset: number,
    limit: number,
    ownerId?: string
  ): Promise<{ rows: Client[]; total: number }> {
    const pool = getPool();
    if (ownerId) {
      const { rows } = await pool.query(
        `SELECT * FROM clients WHERE deleted_at IS NULL AND owner_id=$3 ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
        [limit, offset, ownerId]
      );
      const { rows: countRows } = await pool.query(
        `SELECT COUNT(1) AS count FROM clients WHERE deleted_at IS NULL AND owner_id=$1`,
        [ownerId]
      );
      return { rows: rows.map(this.map), total: Number(countRows[0].count) };
    } else {
      const { rows } = await pool.query(
        `SELECT * FROM clients WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
        [limit, offset]
      );
      const { rows: countRows } = await pool.query(
        `SELECT COUNT(1) AS count FROM clients WHERE deleted_at IS NULL`
      );
      return { rows: rows.map(this.map), total: Number(countRows[0].count) };
    }
  }
  private map(row: any): Client {
    return {
      id: row.id,
      name: row.name,
      ownerId: row.owner_id,
      email: row.email,
      passwordHash: row.password_hash,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at
    };
  }
}
