import { ClientRepository } from '../../domain/interfaces/ClientRepository';
import { FavoriteRepository } from '../../domain/interfaces/FavoriteRepository';
import {
  ClientNotFoundError,
  FavoriteAlreadyExistsError,
} from '../../domain/errors';
import { Favorite, ProductRatingSnapshot } from '../../domain/entities/Favorite';
import { getProductById } from '../../infra/external/FakeStoreService';
import { randomUUID } from 'crypto';

/**
 * Use case for adding a favourite product for a client. Validates that
 * the client exists, ensures the product is not already favourited, and
 * retrieves product details from the FakeStore API. A snapshot of the
 * product information is persisted to avoid repeated external calls.
 */
export class AddFavoriteUseCase {
  constructor(
    private clientRepo: ClientRepository,
    private favRepo: FavoriteRepository
  ) {}

  async execute(clientId: string, productId: number): Promise<Favorite> {
    const client = await this.clientRepo.findById(clientId);
    if (!client) {
      throw new ClientNotFoundError();
    }
    const existing = await this.favRepo.findFavorite(clientId, productId);
    if (existing) {
      throw new FavoriteAlreadyExistsError();
    }
    const product = await getProductById(productId);
    const fav: Favorite = {
      id: randomUUID(),
      clientId,
      productId: product.id,
      productTitle: product.title,
      productImage: product.image,
      productPrice: product.price,
  productRating: product.rating as ProductRatingSnapshot,
      createdAt: new Date(),
    };
    await this.favRepo.addFavorite(fav);
    return fav;
  }
}