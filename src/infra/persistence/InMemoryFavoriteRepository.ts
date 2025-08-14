import { Favorite } from '../../domain/entities/Favorite';
import { FavoriteRepository } from '../../domain/interfaces/FavoriteRepository';

/**
 * In‑memory implementation of FavoriteRepository. Uses an array to
 * store favourites and ensures uniqueness via repository methods. This
 * implementation is not efficient for large datasets but suffices for
 * demonstration and testing. In production you should persist favourites
 * in a relational database with appropriate unique constraints and
 * indexes.
 */
export class InMemoryFavoriteRepository implements FavoriteRepository {
  private favourites: Favorite[] = [];

  async addFavorite(fav: Favorite): Promise<void> {
    this.favourites.push(fav);
  }

  async removeFavorite(clientId: string, productId: number): Promise<void> {
    this.favourites = this.favourites.filter(
      (f) => !(f.clientId === clientId && f.productId === productId)
    );
  }

  async getFavoritesByClient(clientId: string): Promise<Favorite[]> {
    return this.favourites.filter((f) => f.clientId === clientId);
  }

  async findFavorite(clientId: string, productId: number): Promise<Favorite | null> {
    return (
      this.favourites.find((f) => f.clientId === clientId && f.productId === productId) ||
      null
    );
  }
}