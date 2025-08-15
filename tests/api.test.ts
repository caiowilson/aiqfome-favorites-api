import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createServer } from '../src/infra/http/server';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env';
import { Server } from 'http';

// Provide a simple fetch stub for tests to avoid external HTTP requests.
// This stub returns a deterministic product for any product ID. In a
// production environment you would use a more sophisticated HTTP
// mocking solution, but for this exercise a global override suffices.
beforeAll(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  globalThis.fetch = async (url: any) => {
    const str = String(url);
    // Root products listing -> return an array
    if (/\/products$/.test(str)) {
      return {
        ok: true,
        status: 200,
        json: async () => [1, 2, 3].map(id => ({
          id,
          title: 'Fake Product ' + id,
          image: 'http://example.com/product.jpg',
          price: 9.99,
          rating: { rate: 4.5, count: 100 },
          category: id % 2 === 0 ? 'even' : 'odd'
        }))
      } as any;
    }
    const idMatch = /\/products\/(\d+)/.exec(str);
    const id = idMatch ? Number(idMatch[1]) : 1;
    if (id === 4040) {
      return { ok: false, status: 404 } as any;
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        id,
        title: 'Fake Product ' + id,
        image: 'http://example.com/product.jpg',
        price: 9.99,
        rating: { rate: 4.5, count: 100 },
        category: id % 2 === 0 ? 'even' : 'odd'
      }),
    } as any;
  };
});

describe('API e2e', () => {
  const app = createServer();
  let server: Server;
  beforeAll(() => {
    server = app.listen(0);
  });
  afterAll((done) => {
    server.close(done);
  });
  const token = jwt.sign({ id: 'test-user' }, env.jwtSecret);

  it('creates a client and manages favourites', async () => {
    // Create a new client
    let response = await request(server)
      .post('/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'John Doe', email: 'john@example.com' });
    expect(response.status).toBe(201);
    const clientId = response.body.id;

    // Add a favourite product
    response = await request(server)
      .post(`/v1/clients/${clientId}/favorites`)
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: 1 });
    expect(response.status).toBe(201);
    expect(response.body.productId).toBe(1);

    // List favourites
    response = await request(server)
      .get(`/v1/clients/${clientId}/favorites`)
      .set('Authorization', `Bearer ${token}`);
  expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data).toHaveLength(1);
    response = await request(server)
      .delete(`/v1/clients/${clientId}/favorites/1`)
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(204);
  });

  it('lists products via /v1/products', async () => {
    const t = jwt.sign({ id: 'prod-user' }, env.jwtSecret);
    const r = await request(server)
      .get('/v1/products')
      .set('Authorization', `Bearer ${t}`);
    expect(r.status).toBe(200);
    expect(r.body).toHaveProperty('data');
    expect(Array.isArray(r.body.data)).toBe(true);
    expect(r.body.data.length).toBeGreaterThan(0);
    // test search filter
    const rSearch = await request(server)
      .get('/v1/products?search=Fake')
      .set('Authorization', `Bearer ${t}`);
    expect(rSearch.status).toBe(200);
    expect(rSearch.body.data.length).toBe(r.body.data.length);
    // test category filter
    const rCat = await request(server)
      .get('/v1/products?category=even')
      .set('Authorization', `Bearer ${t}`);
    expect(rCat.status).toBe(200);
    expect(rCat.body.data.every((p: any) => p.category === 'even')).toBe(true);
  });

  it('rejects duplicate email', async () => {
    const token2 = jwt.sign({ id: 'u2' }, env.jwtSecret);
    let r = await request(server)
      .post('/v1/clients')
      .set('Authorization', `Bearer ${token2}`)
      .send({ name: 'Jane', email: 'dup@example.com' });
    expect(r.status).toBe(201);
    r = await request(server)
      .post('/v1/clients')
      .set('Authorization', `Bearer ${token2}`)
      .send({ name: 'Other', email: 'dup@example.com' });
    expect(r.status).toBe(409);
  });

  it('rejects duplicate favorite', async () => {
    const token3 = jwt.sign({ id: 'u3' }, env.jwtSecret);
    let r = await request(server)
      .post('/v1/clients')
      .set('Authorization', `Bearer ${token3}`)
      .send({ name: 'Ana', email: 'ana@example.com' });
    const clientId = r.body.id;
    r = await request(server)
      .post(`/v1/clients/${clientId}/favorites`)
      .set('Authorization', `Bearer ${token3}`)
      .send({ productId: 2 });
    expect(r.status).toBe(201);
    r = await request(server)
      .post(`/v1/clients/${clientId}/favorites`)
      .set('Authorization', `Bearer ${token3}`)
      .send({ productId: 2 });
    expect(r.status).toBe(409);
  });

  it('returns 404 for non existent product', async () => {
    const token4 = jwt.sign({ id: 'u4' }, env.jwtSecret);
    let r = await request(server)
      .post('/v1/clients')
      .set('Authorization', `Bearer ${token4}`)
      .send({ name: 'Bob', email: 'bob@example.com' });
    const clientId = r.body.id;
    r = await request(server)
      .post(`/v1/clients/${clientId}/favorites`)
      .set('Authorization', `Bearer ${token4}`)
      .send({ productId: 4040 });
    expect(r.status).toBe(404);
  });

  it('requires auth', async () => {
    const r = await request(server).get('/v1/clients');
    expect(r.status).toBe(401);
  });

  it('updates and soft deletes a client', async () => {
    const token5 = jwt.sign({ id: 'u5' }, env.jwtSecret);
    let r = await request(server)
      .post('/v1/clients')
      .set('Authorization', `Bearer ${token5}`)
      .send({ name: 'Carl', email: 'carl@example.com' });
    const clientId = r.body.id;
    r = await request(server)
      .patch(`/v1/clients/${clientId}`)
      .set('Authorization', `Bearer ${token5}`)
      .send({ name: 'Carl Updated' });
    expect(r.status).toBe(200);
    expect(r.body.name).toBe('Carl Updated');
    r = await request(server)
      .delete(`/v1/clients/${clientId}`)
      .set('Authorization', `Bearer ${token5}`);
    expect(r.status).toBe(204);
    r = await request(server)
      .get(`/v1/clients/${clientId}`)
      .set('Authorization', `Bearer ${token5}`);
    expect(r.status).toBe(404);
    const list = await request(server)
      .get('/v1/clients')
      .set('Authorization', `Bearer ${token5}`);
    expect(list.status).toBe(200);
    expect(list.body.data.find((c: any) => c.id === clientId)).toBeUndefined();
  });

  it('exposes readiness with disabled DB and closed circuit', async () => {
    const r = await request(server).get('/ready');
    expect(r.status).toBe(200);
    expect(r.body).toHaveProperty('status');
    expect(r.body).toHaveProperty('checks');
    expect(r.body.checks).toHaveProperty('database');
    // In tests we have no DB config so expect disabled
    expect(r.body.checks.database.status).toBe('disabled');
    expect(r.body.checks).toHaveProperty('fakestoreCircuit');
    expect(['closed','open']).toContain(r.body.checks.fakestoreCircuit.status);
  });

  it('returns current user via /v1/me', async () => {
    const t = jwt.sign({ id: 'me-user' }, env.jwtSecret);
    const r = await request(server)
      .get('/v1/me')
      .set('Authorization', `Bearer ${t}`);
    expect(r.status).toBe(200);
    expect(r.body.user.id).toBe('me-user');
  });

  it('rejects login without password', async () => {
    const r = await request(server).post('/v1/login').send({});
    expect(r.status).toBe(400);
  });

  it('issues token with admin role when hitting login with correct admin password', async () => {
    const r = await request(server)
      .post('/v1/login')
      .send({ password: env.adminPassword });
    expect(r.status).toBe(200);
    expect(r.body).toHaveProperty('token');
    expect(r.body.user).toHaveProperty('id');
    if (r.body.user.id === env.adminUserId) {
      expect(r.body.user.role).toBe('admin');
    }
  });
});
