import { describe, it, expect, vi } from 'vitest';
import { InMemoryClientRepository } from '../../src/infra/persistence/InMemoryClientRepository';
import { InMemoryFavoriteRepository } from '../../src/infra/persistence/InMemoryFavoriteRepository';
import { AddFavoriteUseCase } from '../../src/application/favorites/AddFavoriteUseCase';
import { ListFavoritesUseCase } from '../../src/application/favorites/ListFavoritesUseCase';
import { RemoveFavoriteUseCase } from '../../src/application/favorites/RemoveFavoriteUseCase';
import { FavoriteAlreadyExistsError } from '../../src/domain/errors';

// Stub getProductById to avoid network
vi.mock('../../src/infra/external/FakeStoreService', () => ({
  getProductById: async (id: number) => ({
    id,
    title: 'P' + id,
    image: 'img',
    price: 1.23,
    rating: { rate: 4, count: 10 }
  })
}));

describe('Favorite use cases', () => {
  it('adds, lists and removes favorites', async () => {
    const clients = new InMemoryClientRepository();
    const favs = new InMemoryFavoriteRepository();
    const add = new AddFavoriteUseCase(clients, favs);
    const list = new ListFavoritesUseCase(clients, favs);
    const rem = new RemoveFavoriteUseCase(clients, favs);

    const ownerId = 'u1';
    const c = await (
      await import('../../src/application/clients/CreateClientUseCase')
    ).CreateClientUseCase.prototype.execute.call(
      new (await import('../../src/application/clients/CreateClientUseCase')).CreateClientUseCase(
        clients
      ),
      { name: 'X', email: 'x@example.com', ownerId }
    );

    const f = await add.execute(c.id, 10);
    expect(f.productId).toBe(10);

    const list1 = await list.execute(c.id);
    expect(list1).toHaveLength(1);

    await rem.execute(c.id, 10);
    const list2 = await list.execute(c.id);
    expect(list2).toHaveLength(0);
  });

  it('rejects duplicate favorite', async () => {
    const clients = new InMemoryClientRepository();
    const favs = new InMemoryFavoriteRepository();
    const add = new AddFavoriteUseCase(clients, favs);
    const { CreateClientUseCase } = await import(
      '../../src/application/clients/CreateClientUseCase'
    );
    const c = await new CreateClientUseCase(clients).execute({
      name: 'X',
      email: 'dup@example.com',
      ownerId: 'u2'
    });
    await add.execute(c.id, 1);
    await expect(add.execute(c.id, 1)).rejects.toBeInstanceOf(FavoriteAlreadyExistsError);
  });
});
