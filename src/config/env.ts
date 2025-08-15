/**
 * Application environment configuration. Values are read from process.env with
 * sensible defaults to support local development. When deploying, define these
 * variables in your environment or in a .env file loaded by a library such as
 * dotenv. Do not commit secrets to version control.
 */
export const env = {
  /**
   * Port for the HTTP server. Defaults to 3000 if PORT is not defined.
   */
  port: process.env.PORT ? Number(process.env.PORT) : 3000,
  /**
   * Secret used to sign and verify JSON Web Tokens. If JWT_SECRET is not
   * provided, a hard‑coded value is used for development purposes. In
   * production always specify a secure secret via the environment.
   */
  jwtSecret: process.env.JWT_SECRET || 'supersecret',
  /**
   * Base URL for the FakeStore API. In case the external service changes
   * domains or endpoints, adjust this value. The default points to the
   * public fakestore API documented at https://fakestoreapi.com/docs.
   */
  fakestoreBaseUrl: process.env.FAKESTORE_BASE_URL || 'https://fakestoreapi.com',
  /** Database host (when undefined, in-memory repositories are used). */
  dbHost: process.env.DB_HOST,
  dbPort: process.env.DB_PORT ? Number(process.env.DB_PORT) : 5432,
  dbUser: process.env.DB_USER || 'app',
  dbPassword: process.env.DB_PASSWORD || 'app',
  dbName: process.env.DB_NAME || 'app',
  /** Timeout (ms) for external FakeStore fetches */
  productFetchTimeoutMs: process.env.PRODUCT_FETCH_TIMEOUT_MS
    ? Number(process.env.PRODUCT_FETCH_TIMEOUT_MS)
    : 3000,
  /** Optional admin user seeding (for local auth testing) */
  adminUserId: process.env.ADMIN_USER_ID || 'admin-user',
  adminUserEmail: process.env.ADMIN_USER_EMAIL || 'admin@example.com',
  adminUserName: process.env.ADMIN_USER_NAME || 'Admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin123!'
};
