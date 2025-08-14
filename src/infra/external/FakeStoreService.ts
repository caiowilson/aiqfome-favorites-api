// NOTE: fixed relative paths (were one level too shallow) so the module
// correctly imports shared configuration.
import { cache } from '../../config/cache';
import { env } from '../../config/env';
import { ProductNotFoundError, AppError } from '../../domain/errors';
import client from 'prom-client';

// Prometheus metrics for external service
const fakestoreReqCounter = new client.Counter({
  name: 'fakestore_requests_total',
  help: 'FakeStore API requests',
  labelNames: ['operation', 'status']
});
const fakestoreReqDuration = new client.Histogram({
  name: 'fakestore_request_duration_seconds',
  help: 'Duration of FakeStore API requests in seconds',
  labelNames: ['operation', 'status'],
  buckets: [0.05,0.1,0.25,0.5,1,2,5]
});
const fakestoreCircuitOpen = new client.Gauge({
  name: 'fakestore_circuit_open',
  help: 'Circuit breaker state (1=open,0=closed)'
});

// Simple circuit breaker state
let failures = 0;
let openUntil = 0; // timestamp ms when breaker closes
const FAILURE_THRESHOLD = 5;
const OPEN_TIME_MS = 30_000;

function circuitOpen() {
  return Date.now() < openUntil;
}

export function circuitStatus() {
  return { open: circuitOpen(), failures, openUntil };
}

function recordFailure() {
  failures++;
  if (failures >= FAILURE_THRESHOLD) {
    openUntil = Date.now() + OPEN_TIME_MS;
    fakestoreCircuitOpen.set(1);
  }
}

function recordSuccess() {
  failures = 0;
  fakestoreCircuitOpen.set(0);
}

async function timedFetch(url: string): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), env.productFetchTimeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    return res;
  } finally {
    clearTimeout(t);
  }
}

/**
 * Retrieve a product from the FakeStore API. Responses are cached in the
 * in‑memory cache to reduce latency and external API usage. If the API
 * indicates that a product does not exist, a ProductNotFoundError is
 * thrown. Other HTTP failures result in a generic AppError with a 503
 * status code.
 *
 * @param productId ID of the product to fetch
 */
export async function getProductById(productId: number) {
  const key = `product:${productId}`;
  const cached = cache.get<any>(key);
  if (cached) {
    return cached;
  }
  if (circuitOpen()) {
    const fallback = cache.get<any>(key);
    if (fallback) return fallback; // serve stale
  throw new AppError('External service unavailable', 503, 'FAKESTORE_UNAVAILABLE');
  }
  try {
    const end = fakestoreReqDuration.startTimer();
    let statusLabel: string = 'error';
    const response = await timedFetch(`${env.fakestoreBaseUrl}/products/${productId}`);
    if (!response.ok) {
      if (response.status === 404) {
        statusLabel = 'not_found';
        fakestoreReqCounter.inc({ operation: 'getProduct', status: statusLabel });
        end({ operation: 'getProduct', status: statusLabel });
        throw new ProductNotFoundError();
      }
      statusLabel = 'error';
      fakestoreReqCounter.inc({ operation: 'getProduct', status: statusLabel });
      end({ operation: 'getProduct', status: statusLabel });
      throw new AppError('Failed to fetch product', 503, 'FAKESTORE_ERROR');
    }
    const data = await response.json();
    // Cache the product data for subsequent requests
    cache.set(key, data);
    recordSuccess();
    statusLabel = 'success';
    fakestoreReqCounter.inc({ operation: 'getProduct', status: statusLabel });
    end({ operation: 'getProduct', status: statusLabel });
    return data;
  } catch (err) {
    if (err instanceof AppError) {
      if (err.statusCode >= 500) recordFailure();
      fakestoreReqCounter.inc({ operation: 'getProduct', status: 'error' });
      throw err;
    }
    recordFailure();
    const fallback = cache.get<any>(key);
    if (fallback) return fallback;
    fakestoreReqCounter.inc({ operation: 'getProduct', status: 'error' });
    throw new AppError('Failed to fetch product', 503, 'FAKESTORE_ERROR');
  }
}

/** List all products with caching and circuit breaker. */
export async function listProducts() {
  const key = 'products:all';
  const cached = cache.get<any>(key);
  if (cached) return cached;
  if (circuitOpen()) {
    if (cached) return cached;
  throw new AppError('External service unavailable', 503, 'FAKESTORE_UNAVAILABLE');
  }
  try {
    const end = fakestoreReqDuration.startTimer();
    let statusLabel: string = 'error';
    const response = await timedFetch(`${env.fakestoreBaseUrl}/products`);
    if (!response.ok) {
      statusLabel = 'error';
      fakestoreReqCounter.inc({ operation: 'listProducts', status: statusLabel });
      end({ operation: 'listProducts', status: statusLabel });
      throw new AppError('Failed to fetch products', 503, 'FAKESTORE_ERROR');
    }
    const data = await response.json();
    cache.set(key, data);
    recordSuccess();
    statusLabel = 'success';
    fakestoreReqCounter.inc({ operation: 'listProducts', status: statusLabel });
    end({ operation: 'listProducts', status: statusLabel });
    return data;
  } catch (err) {
    if (err instanceof AppError) {
      if (err.statusCode >= 500) recordFailure();
      fakestoreReqCounter.inc({ operation: 'listProducts', status: 'error' });
      throw err;
    }
    recordFailure();
    if (cached) return cached;
    fakestoreReqCounter.inc({ operation: 'listProducts', status: 'error' });
    throw new AppError('Failed to fetch products', 503, 'FAKESTORE_ERROR');
  }
}