/**
 * Circuit Breaker Pattern
 * -----------------------
 * States: CLOSED (normal) -> OPEN (failing, reject fast) -> HALF_OPEN
 * (probing) -> CLOSED | OPEN.
 *
 * One breaker instance is kept per provider name (see CircuitBreakerRegistry
 * below) so a Groq outage doesn't affect Gemini's breaker state.
 */
const FAILURE_THRESHOLD = Number(process.env.CB_FAILURE_THRESHOLD || 5);
const RESET_TIMEOUT_MS = Number(process.env.CB_RESET_TIMEOUT_MS || 30000);

export const STATE = { CLOSED: "CLOSED", OPEN: "OPEN", HALF_OPEN: "HALF_OPEN" };

export class CircuitBreaker {
  constructor(name, { failureThreshold = FAILURE_THRESHOLD, resetTimeoutMs = RESET_TIMEOUT_MS } = {}) {
    this.name = name;
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.state = STATE.CLOSED;
    this.failureCount = 0;
    this.lastFailureAt = null;
    this.openedAt = null;
    this.successCount = 0;
    this.totalCalls = 0;
  }

  #maybeTransitionToHalfOpen() {
    if (this.state === STATE.OPEN && Date.now() - this.openedAt >= this.resetTimeoutMs) {
      this.state = STATE.HALF_OPEN;
    }
  }

  canRequest() {
    this.#maybeTransitionToHalfOpen();
    return this.state !== STATE.OPEN;
  }

  onSuccess() {
    this.successCount++;
    this.totalCalls++;
    if (this.state === STATE.HALF_OPEN) {
      // Probe succeeded - close the circuit and reset counters.
      this.state = STATE.CLOSED;
      this.failureCount = 0;
      this.openedAt = null;
    } else if (this.state === STATE.CLOSED) {
      this.failureCount = 0;
    }
  }

  onFailure(err) {
    this.totalCalls++;
    this.failureCount++;
    this.lastFailureAt = { at: new Date(), message: err?.message };

    if (this.state === STATE.HALF_OPEN) {
      // Probe failed - back to OPEN, restart the timeout window.
      this.state = STATE.OPEN;
      this.openedAt = Date.now();
    } else if (this.state === STATE.CLOSED && this.failureCount >= this.failureThreshold) {
      this.state = STATE.OPEN;
      this.openedAt = Date.now();
    }
  }

  snapshot() {
    this.#maybeTransitionToHalfOpen();
    return {
      name: this.name,
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      totalCalls: this.totalCalls,
      lastFailureAt: this.lastFailureAt,
      willRetryAt:
        this.state === STATE.OPEN ? new Date(this.openedAt + this.resetTimeoutMs).toISOString() : null,
    };
  }

  /** Wrap an async function call with breaker accounting. */
  async execute(fn) {
    if (!this.canRequest()) {
      const err = new Error(`Circuit OPEN for provider "${this.name}" - failing fast`);
      err.circuitOpen = true;
      throw err;
    }
    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      this.onFailure(err);
      throw err;
    }
  }
}

class CircuitBreakerRegistryImpl {
  #breakers = new Map();

  get(providerName) {
    if (!this.#breakers.has(providerName)) {
      this.#breakers.set(providerName, new CircuitBreaker(providerName));
    }
    return this.#breakers.get(providerName);
  }

  snapshotAll() {
    return [...this.#breakers.values()].map((b) => b.snapshot());
  }
}

export const CircuitBreakerRegistry = new CircuitBreakerRegistryImpl();
