import { InMemoryClientRepository } from './InMemoryClientRepository';
import { InMemoryFavoriteRepository } from './InMemoryFavoriteRepository';
import { env } from '../../config/env';

// Lazy import Postgres implementations only if configured
let pgLoaded = false;
let PgClientRepoCls: any;
let PgFavoriteRepoCls: any;
function loadPgIfNeeded() {
  if (pgLoaded || !env.dbHost) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    PgClientRepoCls = require('./pg/PgClientRepository').PgClientRepository;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    PgFavoriteRepoCls = require('./pg/PgFavoriteRepository').PgFavoriteRepository;
    pgLoaded = true;
  } catch (e) {
    // Fallback silently to in-memory if pg modules not available
    pgLoaded = false;
  }
}

/**
 * Export singleton instances of repositories used across the application. In
 * this exercise we rely on in‑memory repositories, but you could swap
 * these implementations for database‑backed versions without changing
 * consumers. Keeping instances in a dedicated module avoids circular
 * dependencies when constructing use cases and routers.
 */
loadPgIfNeeded();
export const clientRepo = pgLoaded ? new PgClientRepoCls() : new InMemoryClientRepository();
export const favoriteRepo = pgLoaded ? new PgFavoriteRepoCls() : new InMemoryFavoriteRepository();
