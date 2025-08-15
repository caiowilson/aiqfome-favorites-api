import { ClientRepository } from '../../domain/interfaces/ClientRepository';
import { Client } from '../../domain/entities/Client';

/**
 * Use case for retrieving all active clients. If pagination or searching
 * is required, extend this class to accept parameters for filtering.
 */
export class GetClientsUseCase {
  constructor(private clientRepo: ClientRepository) {}

  async execute(ownerId?: string): Promise<Client[]> {
    const all = await this.clientRepo.findAll();
    return ownerId ? all.filter((c) => c.ownerId === ownerId) : all;
  }
}
