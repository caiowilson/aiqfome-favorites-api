import { ClientRepository } from '../../domain/interfaces/ClientRepository';
import { ClientNotFoundError, EmailAlreadyExistsError } from '../../domain/errors';

/**
 * Use case for updating client attributes. Validates that the client
 * exists and that the new email (if provided) does not collide with an
 * existing active client. Only name and email are mutable.
 */
export class UpdateClientUseCase {
  constructor(private clientRepo: ClientRepository) {}

  async execute(
    clientId: string,
    { name, email }: { name?: string; email?: string }
  ) {
    const client = await this.clientRepo.findById(clientId);
    if (!client) {
      throw new ClientNotFoundError();
    }
    if (email && email !== client.email) {
      const existing = await this.clientRepo.findByEmail(email);
      if (existing && existing.id !== clientId) {
        throw new EmailAlreadyExistsError();
      }
      client.email = email;
    }
    if (name) {
      client.name = name;
    }
    client.updatedAt = new Date();
    await this.clientRepo.update(client);
    return client;
  }
}