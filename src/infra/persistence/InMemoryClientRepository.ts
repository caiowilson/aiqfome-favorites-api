import { Client } from '../../domain/entities/Client';
import { ClientRepository } from '../../domain/interfaces/ClientRepository';

/**
 * In‑memory implementation of ClientRepository. Stores clients in a Map
 * keyed by client ID. This repository supports soft deletion by
 * populating the deletedAt field without removing the entry. While
 * suitable for testing and local development, replace this class with
 * a proper database implementation (e.g. Postgres) for production.
 */
export class InMemoryClientRepository implements ClientRepository {
  private readonly clients: Map<string, Client> = new Map();

  async create(client: Client): Promise<void> {
    this.clients.set(client.id, client);
  }

  async update(client: Client): Promise<void> {
    this.clients.set(client.id, client);
  }

  async delete(id: string): Promise<void> {
    const existing = this.clients.get(id);
    if (!existing) return;
    existing.deletedAt = new Date();
    this.clients.set(id, existing);
  }

  async findById(id: string): Promise<Client | null> {
    const client = this.clients.get(id);
    if (!client) return null;
    return client.deletedAt ? null : client;
  }

  async findByEmail(email: string): Promise<Client | null> {
    for (const client of this.clients.values()) {
      if (client.email === email && !client.deletedAt) {
        return client;
      }
    }
    return null;
  }

  async findAll(): Promise<Client[]> {
    return Array.from(this.clients.values()).filter((c) => !c.deletedAt);
  }
}
