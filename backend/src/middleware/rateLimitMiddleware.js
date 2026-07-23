import { rateLimiter } from "../patterns/TokenBucketRateLimiter.js";

export function rateLimitMiddleware(req, res, next) {
  const userId = req.headers["x-user-id"] || req.body?.userId || "anonymous";
  const { allowed, remaining, retryAfterMs } = rateLimiter.allow(userId);

  res.set("X-RateLimit-Remaining", String(remaining));
  if (!allowed) {
    res.set("Retry-After", String(Math.ceil(retryAfterMs / 1000)));
    return res.status(429).json({
      error: "Rate limit exceeded",
      retryAfterMs,
      message: `Token bucket empty for user "${userId}". Try again in ~${Math.ceil(retryAfterMs / 1000)}s.`,
    });
  }
  next();
}
