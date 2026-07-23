/**
 * Strategy Pattern - LLMProvider
 * ---------------------------------
 * Every concrete provider (Groq, Gemini, HuggingFace, ...) implements this
 * same contract. The rest of the system (CircuitBreaker, MiddlewareChain,
 * controllers) only ever talks to this interface, never to a concrete
 * provider directly. That's what lets ProviderFactory swap implementations
 * at runtime without the caller knowing or caring.
 */
export class LLMProvider {
  /** @type {string} unique id used in routing, e.g. "groq" */
  name = "base";

  /**
   * Non-streaming completion.
   * @param {{ messages: {role:string,content:string}[], model: string, temperature?: number, maxTokens?: number }} params
   * @returns {Promise<{ text: string, promptTokens: number, completionTokens: number, raw: any }>}
   */
  // eslint-disable-next-line no-unused-vars
  async complete(params) {
    throw new Error(`${this.name} provider did not implement complete()`);
  }

  /**
   * Streaming completion. Must call onToken(chunkString) for every chunk
   * received from the upstream API, and resolve with final usage stats.
   * @param {{ messages: {role:string,content:string}[], model: string, temperature?: number, maxTokens?: number }} params
   * @param {(chunk: string) => void} onToken
   * @returns {Promise<{ promptTokens: number, completionTokens: number }>}
   */
  // eslint-disable-next-line no-unused-vars
  async stream(params, onToken) {
    throw new Error(`${this.name} provider did not implement stream()`);
  }

  /** Cheap heuristic token estimate (~4 chars/token) used when a provider
   *  doesn't return real usage numbers. */
  estimateTokens(text = "") {
    return Math.ceil(text.length / 4);
  }
}
