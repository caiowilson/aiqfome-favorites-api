import { ClientRepository } from '../../domain/interfaces/ClientRepository';
import { FavoriteRepository } from '../../domain/interfaces/FavoriteRepository';
import { ClientNotFoundError } from '../../domain/errors';
import { Favorite } from '../../domain/entities/Favorite';

/**
 * Use case for listing all favourites of a client. Validates that the
 * client exists and returns the favourites sorted by creation time in
 * descending order. Sorting is done in the application layer rather than
 * in the repository so that different strategies can be applied without
 * changing persistence code.
 */
export class ListFavoritesUseCase {
  constructor(
    private clientRepo: ClientRepository,
    private favRepo: FavoriteRepository
  ) {}

  async execute(clientId: string): Promise<Favorite[]> {
    const client = await this.clientRepo.findById(clientId);
    if (!client) {
      throw new ClientNotFoundError();
    }
    const list = await this.favRepo.getFavoritesByClient(clientId);
    return list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}
