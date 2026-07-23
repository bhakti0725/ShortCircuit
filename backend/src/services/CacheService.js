import crypto from "crypto";
import CacheEntry from "../models/CacheEntry.js";

const TTL_SECONDS = Number(process.env.CACHE_TTL_SECONDS || 3600);

/**
 * Cache-Aside Pattern
 * -------------------
 * The caller (MiddlewareChain) is responsible for: check cache -> on miss,
 * call the provider -> write result back to cache. This service just knows
 * how to hash a request into a key and read/write MongoDB. Nothing here
 * "wraps" the provider call itself, which is the defining trait of
 * cache-aside vs. e.g. a read-through cache.
 */
class CacheServiceImpl {
  buildKey({ model, messages, temperature, maxTokens }) {
    const normalized = JSON.stringify({ model, messages, temperature, maxTokens });
    return crypto.createHash("sha256").update(normalized).digest("hex");
  }

  async get(key) {
    const hit = await CacheEntry.findOne({ key }).lean();
    if (!hit) return null;
    return hit.response;
  }

  async set(key, response, { provider, model } = {}) {
    const expiresAt = new Date(Date.now() + TTL_SECONDS * 1000);
    await CacheEntry.findOneAndUpdate(
      { key },
      { key, response, provider, model, expiresAt, createdAt: new Date() },
      { upsert: true }
    );
  }
}

export const CacheService = new CacheServiceImpl();
