import { ClientRepository } from '../../domain/interfaces/ClientRepository';
import { Client } from '../../domain/entities/Client';
import { EmailAlreadyExistsError } from '../../domain/errors';
import { randomUUID } from 'crypto';

/**
 * Use case for creating a new client. Validates email uniqueness and
 * persists the new client via the provided repository.
 */
export class CreateClientUseCase {
  constructor(private clientRepo: ClientRepository) {}

  async execute({
    name,
    email,
    ownerId
  }: {
    name: string;
    email: string;
    ownerId: string;
  }): Promise<Client> {
    const existing = await this.clientRepo.findByEmail(email);
    if (existing) {
      throw new EmailAlreadyExistsError();
    }
    const now = new Date();
    const client: Client = {
      id: randomUUID(),
      ownerId,
      name,
      email,
      createdAt: now,
      updatedAt: now,
      deletedAt: null
    };
    await this.clientRepo.create(client);
    return client;
  }
}
