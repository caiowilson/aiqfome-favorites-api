import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createServer } from '../../src/infra/http/server';
import { env } from '../../src/config/env';

describe('login route', () => {
  const app = createServer();

  it('rejects missing password', async () => {
    const r = await request(app).post('/v1/login').send({});
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('MISSING_PASSWORD');
  });

  it('issues token for correct admin password', async () => {
    const r = await request(app).post('/v1/login').send({ password: env.adminPassword });
    expect(r.status).toBe(200);
    expect(r.body).toHaveProperty('token');
    expect(r.body.user).toHaveProperty('id');
  });
});
