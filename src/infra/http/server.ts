import express from 'express';
import { json } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './swagger';
import pinoHttp from 'pino-http';
import client from 'prom-client';
import { randomUUID } from 'crypto';
import { clientsRouter } from './routes/clients';
import { favoritesRouter } from './routes/favorites';
import { errorHandler } from './middlewares/errorHandler';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { productsRouter } from './routes/products';
import { getPool } from '../persistence/pg/connection';
import { circuitStatus } from '../external/FakeStoreService';
import { authMiddleware, adminGuard } from './middlewares/auth';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';

/**
 * Constructs an Express application, registers routes and middleware, and
 * exposes a factory function so tests can instantiate the app without
 * starting the HTTP listener. A simple login endpoint is provided to
 * generate JWT tokens for demonstration purposes.
 */
export function createServer() {
  const app = express();
  // Parse JSON request bodies
  app.use(json());
  app.use(
    helmet({
      contentSecurityPolicy: false // simplify for dev; enable & configure in prod
    })
  );
  // Basic security / observability middleware
  app.use(cors());
  const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: true,
    legacyHeaders: false
  });
  app.use(generalLimiter);
  // Metrics registry & default metrics (singletons guarded)
  const register = client.register;
  if (!(client as any)._defaultMetricsStarted) {
    client.collectDefaultMetrics();
    (client as any)._defaultMetricsStarted = true;
  }
  const httpHistogram = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request duration in seconds',
    labelNames: ['method', 'route', 'status'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5]
  });
  app.use(pinoHttp());
  // Correlation / trace ID middleware
  app.use((req, res, next) => {
    const incoming = req.header('x-request-id');
    const traceId = incoming || randomUUID();
    (req as any).traceId = traceId;
    res.setHeader('X-Request-Id', traceId);
    next();
  });
  app.use((req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const diff = Number(process.hrtime.bigint() - start) / 1e9;
      const route = (req as any).route?.path || req.path;
      httpHistogram.labels(req.method, route, String(res.statusCode)).observe(diff);
    });
    next();
  });

  // Swagger docs
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  // Raw OpenAPI JSON (for Postman/Hoppscotch import)
  app.get('/docs.json', (_req, res) => res.json(swaggerSpec));

  // Liveness
  app.get('/healthz', (_req, res) => res.json({ status: 'ok' }));
  // Readiness: checks DB (if enabled) and circuit breaker state
  app.get('/ready', async (_req, res) => {
    const checks: Record<string, any> = {};
    let overall = 'ready';
    if (env.dbHost) {
      try {
        await getPool().query('SELECT 1');
        checks.database = { status: 'up' };
      } catch (e: any) {
        checks.database = { status: 'down', details: e.message };
        overall = 'not_ready';
      }
    } else {
      checks.database = { status: 'disabled' };
    }
    const c = circuitStatus();
    checks.fakestoreCircuit = {
      status: c.open ? 'open' : 'closed',
      failures: c.failures,
      openUntil: c.openUntil
    };
    if (c.open) overall = 'degraded';
    const code = overall === 'not_ready' ? 503 : 200;
    res.status(code).json({ status: overall, checks });
  });
  // Prometheus metrics endpoint (no auth for scraping; restrict via network in prod)
  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  });

  // Authenticated user info
  /**
   * @openapi
   * /v1/me:
   *   get:
   *     summary: Get authenticated user info
   *     security: [ { bearerAuth: [] } ]
   *     responses:
   *       200:
   *         description: Current user
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 user:
   *                   type: object
   *                   properties:
   *                     id:
   *                       type: string
   *                     role:
   *                       type: string
   */
  app.get('/v1/me', authMiddleware, (req, res) => {
    res.json({ user: (req as any).user });
  });

  /**
   * @openapi
   * /v1/admin/clients:
   *   get:
   *     summary: List all clients (admin only, ignores soft-deleted filtering rules beyond current design)
   *     security: [ { bearerAuth: [] } ]
   *     responses:
   *       200:
   *         description: Array of clients
   *       401:
   *         description: Unauthorized / not admin
   */
  app.get('/v1/admin/clients', authMiddleware, adminGuard, async (_req, res, next) => {
    try {
      // Use repository paging when available; fallback to findAll
      const { clientRepo } = await import('../persistence/repositories');
      const anyRepo: any = clientRepo as any;
      if (typeof anyRepo.findPage === 'function') {
        const { rows } = await anyRepo.findPage(0, 1000);
        res.json(rows);
      } else {
        const rows = await clientRepo.findAll();
        res.json(rows);
      }
    } catch (e) {
      next(e);
    }
  });

  /**
   * Simplified login route that issues a JWT token. In a real system you
   * would verify user credentials against a database or identity provider.
   */
  // Login-specific limiter (stricter)
  const loginLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.ip || 'unknown'
  });
  const failureTracker: Record<string, { fails: number; nextAllowed: number }> = {};
  app.post('/v1/login', loginLimiter, async (req, res, next) => {
    try {
      const { id, email, password } = req.body || {};
      if (!password) {
        return res.status(400).json({ code: 'MISSING_PASSWORD', message: 'Password is required' });
      }
      if (typeof password !== 'string' || password.length < 8) {
        return res
          .status(400)
          .json({ code: 'WEAK_PASSWORD', message: 'Password must be at least 8 characters' });
      }
      // Determine if attempting admin login (when id/email omitted or matches admin seed)
      const targetId = id || env.adminUserId;
      const targetEmail = email || env.adminUserEmail;
      const isAdminAttempt = targetId === env.adminUserId || targetEmail === env.adminUserEmail;
      const key = targetEmail;
      const now = Date.now();
      const tracker = failureTracker[key];
      if (tracker && tracker.nextAllowed > now) {
        return res
          .status(429)
          .json({ code: 'ACCOUNT_LOCKED', message: 'Too many failed attempts. Try later.' });
      }
      let isAdmin = false;
      if (isAdminAttempt) {
        // Try to load stored hash
        try {
          const { clientRepo } = await import('../persistence/repositories');
          const adminClient = await clientRepo.findByEmail?.(env.adminUserEmail);
          const storedHash = (adminClient as any)?.passwordHash;
          const ok = storedHash
            ? bcrypt.compareSync(password, storedHash)
            : password === env.adminPassword;
          if (!ok) {
            failureTracker[key] = {
              fails: tracker ? tracker.fails + 1 : 1,
              nextAllowed:
                (tracker ? tracker.fails + 1 : 1) >= 5
                  ? now + Math.min(600000, 2 ** (tracker ? tracker.fails : 0) * 1000)
                  : 0
            };
            return res
              .status(401)
              .json({ code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' });
          }
          isAdmin = true;
          if (tracker) delete failureTracker[key];
        } catch (e) {
          return res.status(500).json({ code: 'LOGIN_ERROR', message: 'Login failed' });
        }
      }
      // Non-admin demo user: accept any password but don't grant admin role
      const payload: any = { id: targetId };
      if (isAdmin) payload.role = 'admin';
      const token = jwt.sign(payload, env.jwtSecret, { expiresIn: '1h' });
      return res.json({
        token,
        user: { id: targetId, email: targetEmail, role: isAdmin ? 'admin' : 'user' }
      });
    } catch (e) {
      next(e);
    }
  });

  // Mount client and favourite routers under the /v1/clients prefix
  app.use('/v1/clients', clientsRouter);
  app.use('/v1/clients', favoritesRouter);
  app.use('/v1', productsRouter);

  // Error handling middleware must be registered last
  app.use(errorHandler);
  return app;
}

// Start the server if this module is executed directly. When imported by
// tests, the listener is not started, allowing Supertest to mount the
// application in memory.
if (require.main === module) {
  const app = createServer();
  app.listen(env.port, () => {
    console.log(`Server running on port ${env.port}`);
  });
}
