import { describe, it, expect } from 'vitest';
import { InMemoryClientRepository } from '../../src/infra/persistence/InMemoryClientRepository';
import { CreateClientUseCase } from '../../src/application/clients/CreateClientUseCase';
import { EmailAlreadyExistsError } from '../../src/domain/errors';

describe('CreateClientUseCase', () => {
  it('creates a new client', async () => {
    const repo = new InMemoryClientRepository();
    const usecase = new CreateClientUseCase(repo);
    const client = await usecase.execute({ name: 'A', email: 'a@example.com', ownerId: 'u1' });
    expect(client.id).toBeDefined();
    expect(client.ownerId).toBe('u1');
    expect(client.email).toBe('a@example.com');
    const found = await repo.findByEmail('a@example.com');
    expect(found?.id).toBe(client.id);
  });

  it('rejects duplicate email', async () => {
    const repo = new InMemoryClientRepository();
    const usecase = new CreateClientUseCase(repo);
    await usecase.execute({ name: 'A', email: 'dup@example.com', ownerId: 'u1' });
    await expect(
      usecase.execute({ name: 'B', email: 'dup@example.com', ownerId: 'u2' })
    ).rejects.toBeInstanceOf(EmailAlreadyExistsError);
  });
});
