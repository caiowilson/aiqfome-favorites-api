import { createServer } from './infra/http/server';
import { env } from './config/env';
import { runMigrations } from './infra/persistence/pg/migrate';
import { getPool } from './infra/persistence/pg/connection';
import { clientRepo } from './infra/persistence/repositories';
import { randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';

// Entry point for the application. Creates and starts the Express server.
async function start() {
  if (env.dbHost) {
    try {
      await runMigrations();
      console.log('Migrations applied');
      // Optional: initial product sync for scalable listing
      try {
        const { syncProductsFromFakeStore } = await import('./infra/persistence/pg/productSync');
        await syncProductsFromFakeStore();
        console.log('Initial product sync completed');
      } catch (e) {
        console.warn('Product sync skipped or failed', e);
      }
      // Seed admin user if not exists
      try {
        const existing = await clientRepo.findByEmail?.(env.adminUserEmail);
        if (!existing) {
          const uuidRegex = /^[0-9a-fA-F-]{36}$/;
          const adminId = uuidRegex.test(env.adminUserId) ? env.adminUserId : randomUUID();
          const createFn: any = (clientRepo as any).create;
          if (createFn) {
            const passwordHash = bcrypt.hashSync(env.adminPassword, 10);
            await createFn({
              id: adminId,
              ownerId: adminId,
              name: env.adminUserName,
              email: env.adminUserEmail,
              passwordHash,
              createdAt: new Date(),
              updatedAt: new Date(),
              deletedAt: null
            });
            console.log('Seeded admin user', env.adminUserEmail, 'id:', adminId);
          }
        }
      } catch (e) {
        console.warn('Admin seed failed', e);
      }
    } catch (e) {
      console.error('Migration error', e);
      process.exit(1);
    }
  }
  const app = createServer();
  const server = app.listen(env.port, () => {
    console.log(`Server running on port ${env.port}`);
  });
  const shutdown = async () => {
    console.log('Shutting down...');
    server.close(async () => {
      if (env.dbHost) {
        await getPool().end();
      }
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
