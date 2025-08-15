/**
 * Simple in‑memory cache used to store responses from the FakeStore API. Each
 * entry in the cache includes an expiry timestamp so that data older than
 * the configured TTL is automatically discarded. While this implementation
 * satisfies the caching requirement for the exercise, in a real system you
 * would likely replace this with a Redis or Memcached client.
 */
class Cache {
  private data: Map<string, { value: any; expires: number }> = new Map();
  constructor(private ttlMs: number) {}

  /**
   * Retrieve a value from the cache if it exists and has not expired.
   * @param key Unique key for the cached item
   */
  get<T>(key: string): T | null {
    const entry = this.data.get(key);
    if (!entry) return null;
    // If the entry has expired, remove it and return null
    if (Date.now() > entry.expires) {
      this.data.delete(key);
      return null;
    }
    return entry.value;
  }

  /**
   * Store a value in the cache under the provided key. The value expires
   * automatically after ttlMs milliseconds.
   * @param key Unique key for the cached item
   * @param value Data to cache
   */
  set(key: string, value: any) {
    this.data.set(key, { value, expires: Date.now() + this.ttlMs });
  }
}

// Instantiate a cache with a 15 minute time‑to‑live. TTL is defined in
// milliseconds (15 * 60 * 1000).
export const cache = new Cache(15 * 60 * 1000);
