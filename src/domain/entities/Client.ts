/**
 * Representation of a client within the system. The entity includes
 * fields needed for persistence and domain logic. Soft deletion is
 * modelled via the optional deletedAt property. When deletedAt is
 * populated, the client should be considered inactive.
 */
export interface Client {
  id: string;
  /** User (JWT subject) that owns this client record */
  ownerId: string;
  name: string;
  email: string;
  /** Optional password hash (argon2/bcrypt). Only for auth-enabled users */
  passwordHash?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}
