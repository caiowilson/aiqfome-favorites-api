import { ClientRepository } from '../../domain/interfaces/ClientRepository';
import { FavoriteRepository } from '../../domain/interfaces/FavoriteRepository';
import { ClientNotFoundError, FavoriteNotFoundError } from '../../domain/errors';

/**
 * Use case for removing a favourite product. Ensures that the client and
 * favourite exist before delegating the removal to the repository. Does
 * not return a value; callers should rely on HTTP status codes for
 * signalling success.
 */
export class RemoveFavoriteUseCase {
  constructor(
    private clientRepo: ClientRepository,
    private favRepo: FavoriteRepository
  ) {}

  async execute(clientId: string, productId: number): Promise<void> {
    const client = await this.clientRepo.findById(clientId);
    if (!client) {
      throw new ClientNotFoundError();
    }
    const existing = await this.favRepo.findFavorite(clientId, productId);
    if (!existing) {
      throw new FavoriteNotFoundError();
    }
    await this.favRepo.removeFavorite(clientId, productId);
  }
}
