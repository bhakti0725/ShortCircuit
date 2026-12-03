import { CircuitBreakerRegistry } from "../patterns/CircuitBreaker.js";
import { ProviderFactory } from "../factory/ProviderFactory.js";
import { CacheService } from "./CacheService.js";
import UsageLog, { COST_PER_1K } from "../models/UsageLog.js";

/**
 * Decorator / Middleware Chain
 * ----------------------------
 * Wraps the "bare" act of calling a provider with layers of cross-cutting
 * concerns, each one only responsible for its own thing:
 *
 *   logging -> cache-aside -> circuit-breaker+failover -> retry -> provider.complete()
 *
 * Each layer decorates the next function it's given, same shape in, same
 * shape out - that's the decorator pattern. Swapping/reordering a layer
 * doesn't require touching the others.
 */

function estimateCost(provider, promptTokens, completionTokens) {
  const rate = COST_PER_1K[provider] || { prompt: 0, completion: 0 };
  return (promptTokens / 1000) * rate.prompt + (completionTokens / 1000) * rate.completion;
}

async function logUsage({ userId, provider, model, promptTokens, completionTokens, cacheHit, latencyMs }) {
  try {
    await UsageLog.create({
      userId,
      provider,
      model,
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
      estimatedCostUsd: estimateCost(provider, promptTokens, completionTokens),
      cacheHit,
      latencyMs,
    });
  } catch (err) {
    console.error("[usage] failed to log:", err.message);
  }
}

/** Retry layer: retries transient failures with exponential backoff.
 *  Does NOT retry when the circuit breaker itself rejected the call
 *  (circuitOpen === true) - that's a fast-fail signal, not a transient blip. */
async function withRetry(fn, { retries = 2, baseDelayMs = 300 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (err.circuitOpen) throw err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt));
      }
    }
  }
  throw lastErr;
}

/** Circuit-breaker + failover layer: tries the requested provider through
 *  its breaker; on breaker-open or exhausted retries, walks the fallback
 *  chain from ProviderFactory. */
async function withBreakerAndFailover(modelString, callFn) {
  const attemptedProviders = [];
  let currentModelString = modelString;

  // Try requested provider, then fall back through the chain.
  const providersToTry = [currentModelString.split(":")[0]];
  const [, ...modelRest] = currentModelString.split(":");
  const bareModel = modelRest.join(":");

  const chain = [providersToTry[0], ...ProviderFactory.fallbackChain(providersToTry[0])];

  let lastErr;
  for (const providerName of chain) {
    const breaker = CircuitBreakerRegistry.get(providerName);
    attemptedProviders.push(providerName);
    try {
      const result = await breaker.execute(() =>
        withRetry(() => callFn(providerName, providerName === chain[0] ? bareModel : undefined))
      );
      return { ...result, attemptedProviders, servedBy: providerName };
    } catch (err) {
      lastErr = err;
      console.warn(`[chain] provider "${providerName}" failed: ${err.message} - trying next`);
    }
  }
  const err = new Error(
    `All providers failed or unavailable (tried: ${attemptedProviders.join(", ")}). Last error: ${lastErr?.message}`
  );
  err.attemptedProviders = attemptedProviders;
  throw err;
}

/**
 * Non-streaming pipeline: logging -> cache -> breaker/failover -> retry -> provider
 */
export async function runCompletion({ userId, modelString, messages, temperature, maxTokens, useCache = true }) {
  const start = Date.now();
  const cacheKey = CacheService.buildKey({ model: modelString, messages, temperature, maxTokens });

  if (useCache) {
    const cached = await CacheService.get(cacheKey);
    if (cached) {
      await logUsage({
        userId,
        provider: cached.provider,
        model: cached.model,
        promptTokens: cached.promptTokens,
        completionTokens: cached.completionTokens,
        cacheHit: true,
        latencyMs: Date.now() - start,
      });
      return { ...cached, cacheHit: true, latencyMs: Date.now() - start };
    }
  }

  const { servedBy, attemptedProviders, text, promptTokens, completionTokens, model } =
    await withBreakerAndFailover(modelString, async (providerName, bareModel) => {
      const { provider, model: resolvedModel } = ProviderFactory.resolve(`${providerName}:${bareModel || ""}`);
      const effectiveModel = bareModel || resolvedModel || defaultModelFor(providerName);
      const out = await provider.complete({ messages, model: effectiveModel, temperature, maxTokens });
      return { ...out, model: effectiveModel };
    });

  const responsePayload = { text, provider: servedBy, model, promptTokens, completionTokens, attemptedProviders };

  if (useCache) await CacheService.set(cacheKey, responsePayload, { provider: servedBy, model });

  await logUsage({
    userId,
    provider: servedBy,
    model,
    promptTokens,
    completionTokens,
    cacheHit: false,
    latencyMs: Date.now() - start,
  });

  return { ...responsePayload, cacheHit: false, latencyMs: Date.now() - start };
}

/**
 * Streaming pipeline: same breaker/failover/retry shape, but tokens are
 * pushed to the caller's onToken callback as they arrive (no cache-aside
 * here - streaming responses aren't cached, only final completions are).
 */
export async function runStreamingCompletion({ userId, modelString, messages, temperature, maxTokens, onToken }) {
  const start = Date.now();
  const { servedBy, attemptedProviders, promptTokens, completionTokens, model } = await withBreakerAndFailover(
    modelString,
    async (providerName, bareModel) => {
      const { provider, model: resolvedModel } = ProviderFactory.resolve(`${providerName}:${bareModel || ""}`);
      const effectiveModel = bareModel || resolvedModel || defaultModelFor(providerName);
      const usage = await provider.stream({ messages, model: effectiveModel, temperature, maxTokens }, onToken);
      return { ...usage, model: effectiveModel };
    }
  );

  await logUsage({
    userId,
    provider: servedBy,
    model,
    promptTokens,
    completionTokens,
    cacheHit: false,
    latencyMs: Date.now() - start,
  });

  return { provider: servedBy, model, attemptedProviders, promptTokens, completionTokens };
}

function defaultModelFor(providerName) {
  return (
    { groq: "openai/gpt-oss-20b", gemini: "gemini-flash-latest", huggingface: "meta-llama/Llama-3.2-3B-Instruct" }[
      providerName
    ] || undefined
  );
}
