import { CircuitBreakerRegistry } from "../patterns/CircuitBreaker.js";
import { ProviderFactory } from "../factory/ProviderFactory.js";
import { rateLimiter } from "../patterns/TokenBucketRateLimiter.js";

// Touch each breaker once so the dashboard shows all providers even before
// any traffic has hit them, instead of an empty list.
["groq", "gemini", "huggingface"].forEach((p) => CircuitBreakerRegistry.get(p));

export function getSystemStatus(req, res) {
  const userId = req.headers["x-user-id"] || req.query.userId || "anonymous";
  res.json({
    breakers: CircuitBreakerRegistry.snapshotAll(),
    availableModels: ProviderFactory.listAvailable(),
    rateLimit: rateLimiter.snapshot(userId),
    configuredProviders: {
      groq: Boolean(process.env.GROQ_API_KEY),
      gemini: Boolean(process.env.GEMINI_API_KEY),
      huggingface: Boolean(process.env.HF_API_KEY),
    },
  });
}
