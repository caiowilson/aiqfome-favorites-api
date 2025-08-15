import { Favorite } from '../entities/Favorite';

/**
 * Abstraction for persistence of favourite products. This repository
 * enforces uniqueness of favourites per client and supports listing and
 * deletion operations. The API uses product identifiers from an external
 * service; however snapshots of product data are stored locally to
 * enable fast retrieval.
 */
export interface FavoriteRepository {
  /**
   * Persist a new favourite product. Implementations must ensure that
   * duplicates (same clientId and productId) cannot be inserted.
   */
  addFavorite(fav: Favorite): Promise<void>;

  /**
   * Remove a favourite by client and product. If the favourite does not
   * exist, no error should be thrown; higher layers handle existence.
   */
  removeFavorite(clientId: string, productId: number): Promise<void>;

  /**
   * List all favourites for a given client. The list should be ordered by
   * creation time descending in the use case layer rather than here.
   */
  getFavoritesByClient(clientId: string): Promise<Favorite[]>;

  /**
   * Retrieve a single favourite, identified by client and product. Return
   * null if no such favourite exists. This is used to prevent duplicates
   * when adding new favourites.
   */
  findFavorite(clientId: string, productId: number): Promise<Favorite | null>;

  /**
   * Optional efficient pagination for a client's favourites. Implementations
   * that support server‑side paging (e.g. PostgreSQL) should return the
   * requested window and the total number of favourites for the client. The
   * list must be ordered by creation time descending to match existing
   * semantics. In‑memory implementations can omit this (route will fallback).
   */
  findPageByClient?(
    clientId: string,
    offset: number,
    limit: number
  ): Promise<{ rows: Favorite[]; total: number }>;
}
