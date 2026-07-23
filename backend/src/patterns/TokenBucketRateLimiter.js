/**
 * Token Bucket Rate Limiter (per-user)
 * ------------------------------------
 * Each user gets a bucket with `capacity` tokens that refills continuously
 * at `refillPerSec` tokens/second. Every request costs 1 token. This is
 * smoother than a fixed window because it allows short bursts up to
 * `capacity` while still enforcing a steady average rate long-term.
 *
 * In-memory Map keyed by userId - swap for a Redis-backed store (INCR +
 * EXPIRE or a Lua script) to make this work across multiple server
 * instances; the interface below (`allow(userId)`) would stay identical.
 */
export class TokenBucketRateLimiter {
  constructor({
    capacity = Number(process.env.RATE_LIMIT_CAPACITY || 20),
    refillPerSec = Number(process.env.RATE_LIMIT_REFILL_PER_SEC || 0.5),
  } = {}) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
    this.buckets = new Map(); // userId -> { tokens, lastRefill }
  }

  #getBucket(userId) {
    if (!this.buckets.has(userId)) {
      this.buckets.set(userId, { tokens: this.capacity, lastRefill: Date.now() });
    }
    return this.buckets.get(userId);
  }

  #refill(bucket) {
    const now = Date.now();
    const elapsedSec = (now - bucket.lastRefill) / 1000;
    const refillAmount = elapsedSec * this.refillPerSec;
    if (refillAmount > 0) {
      bucket.tokens = Math.min(this.capacity, bucket.tokens + refillAmount);
      bucket.lastRefill = now;
    }
  }

  /** @returns {{ allowed: boolean, remaining: number, retryAfterMs: number }} */
  allow(userId, cost = 1) {
    const bucket = this.#getBucket(userId);
    this.#refill(bucket);

    if (bucket.tokens >= cost) {
      bucket.tokens -= cost;
      return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfterMs: 0 };
    }
    const deficit = cost - bucket.tokens;
    const retryAfterMs = Math.ceil((deficit / this.refillPerSec) * 1000);
    return { allowed: false, remaining: Math.floor(bucket.tokens), retryAfterMs };
  }

  snapshot(userId) {
    const bucket = this.#getBucket(userId);
    this.#refill(bucket);
    return { userId, tokens: Math.floor(bucket.tokens), capacity: this.capacity };
  }
}

export const rateLimiter = new TokenBucketRateLimiter();
