import { describe, it, expect } from 'vitest';
import { InMemoryClientRepository } from '../../src/infra/persistence/InMemoryClientRepository';
import { CreateClientUseCase } from '../../src/application/clients/CreateClientUseCase';
import { UpdateClientUseCase } from '../../src/application/clients/UpdateClientUseCase';
import { EmailAlreadyExistsError } from '../../src/domain/errors';

describe('UpdateClientUseCase - email collision', () => {
  it('rejects updating email to an existing one', async () => {
    const repo = new InMemoryClientRepository();
    const create = new CreateClientUseCase(repo);
    const update = new UpdateClientUseCase(repo);

    const ownerId = 'u1';
    const a = await create.execute({ name: 'A', email: 'a@example.com', ownerId });
    const b = await create.execute({ name: 'B', email: 'b@example.com', ownerId });

    await expect(update.execute(b.id, { email: 'a@example.com' })).rejects.toBeInstanceOf(
      EmailAlreadyExistsError
    );
    // invariant: b email unchanged
    const all = await repo.findAll();
    const bb = all.find((x) => x.id === b.id)!;
    expect(bb.email).toBe('b@example.com');
  });
});
