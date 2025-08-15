import { ClientRepository } from '../../domain/interfaces/ClientRepository';
import { ClientNotFoundError } from '../../domain/errors';

/**
 * Use case for soft deleting a client. Ensures that the client exists and
 * delegates the deletion to the repository. Soft deletion is implemented
 * via the deletedAt field; thus favourites remain linked for auditing.
 */
export class DeleteClientUseCase {
  constructor(private clientRepo: ClientRepository) {}

  async execute(id: string): Promise<void> {
    const client = await this.clientRepo.findById(id);
    if (!client) {
      throw new ClientNotFoundError();
    }
    await this.clientRepo.delete(id);
  }
}
