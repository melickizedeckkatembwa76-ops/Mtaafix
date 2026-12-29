/** Small in-memory TTL cache with LRU-style eviction (insertion order). */
export class TtlCache {
  constructor({ ttlMs = 60000, maxEntries = 1000 } = {}) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    this.map = new Map();
  }

  get(key) {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    // refresh recency
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key, value, ttlMs = this.ttlMs) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expiresAt: Date.now() + ttlMs });
    while (this.map.size > this.maxEntries) {
      this.map.delete(this.map.keys().next().value);
    }
  }

  clear() {
    this.map.clear();
  }

  get size() {
    return this.map.size;
  }
}

/**
 * Serialises calls so consecutive outbound requests are at least `minIntervalMs` apart.
 * Used to respect public geocoder fair-use policies (Photon, Nominatim 1 req/s).
 */
export class MinIntervalLimiter {
  constructor(minIntervalMs) {
    this.minIntervalMs = minIntervalMs;
    this.next = 0;
  }

  async wait() {
    const now = Date.now();
    const slot = Math.max(now, this.next);
    this.next = slot + this.minIntervalMs;
    const delay = slot - now;
    if (delay > 0) await new Promise((r) => setTimeout(r, delay));
  }
}
