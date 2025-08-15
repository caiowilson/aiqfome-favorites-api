import { Client } from '../entities/Client';

/**
 * Abstraction for persistence of clients. Implementations may use
 * relational databases, document stores or in‑memory collections. The
 * methods defined here support the use cases required by the API.
 */
export interface ClientRepository {
  /**
   * Persist a newly created client.
   */
  create(client: Client): Promise<void>;

  /**
   * Update an existing client. Use this for both attribute updates and
   * soft deletion. Implementations should update the updatedAt timestamp.
   */
  update(client: Client): Promise<void>;

  /**
   * Soft delete a client by marking the deletedAt timestamp. Do not
   * permanently remove records so that favourites remain referentially
   * consistent.
   */
  delete(id: string): Promise<void>;

  /**
   * Find a client by its unique identifier. If the client has been soft
   * deleted, null should be returned.
   */
  findById(id: string): Promise<Client | null>;

  /**
   * Find a client by email. Email uniqueness is enforced at the domain
   * level; implementations should only return active (not deleted) clients.
   */
  findByEmail(email: string): Promise<Client | null>;

  /**
   * Return all active clients. Deleted clients should not appear in the
   * list. Pagination and filtering may be added via optional parameters in
   * more advanced implementations.
   */
  findAll(): Promise<Client[]>;
  /**
   * Return a page of active clients with total count for pagination when supported.
   * Default implementation may delegate to findAll and slice.
   */
  findPage?(offset: number, limit: number): Promise<{ rows: Client[]; total: number }>;
}
