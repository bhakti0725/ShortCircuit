import { GroqProvider } from "../providers/GroqProvider.js";
import { GeminiProvider } from "../providers/GeminiProvider.js";
import { HFProvider } from "../providers/HFProvider.js";

/**
 * Factory Pattern - ProviderFactory
 * ---------------------------------
 * Model strings are addressed as "provider:model", e.g. "groq:llama-3.1-8b-instant".
 * The factory is the single place that knows how to turn that string into a
 * concrete LLMProvider instance + the bare model name to send upstream.
 * Providers are instantiated once and cached (they're stateless besides the
 * API key), so repeated calls don't pay constructor cost.
 */
class ProviderFactoryImpl {
  #cache = new Map();

  #build(providerName) {
    switch (providerName) {
      case "groq":
        return new GroqProvider(process.env.GROQ_API_KEY);
      case "gemini":
        return new GeminiProvider(process.env.GEMINI_API_KEY);
      case "huggingface":
        return new HFProvider(process.env.HF_API_KEY);
      default:
        throw new Error(`Unknown provider "${providerName}"`);
    }
  }

  /** @returns {{ provider: import('../providers/LLMProvider.js').LLMProvider, model: string }} */
  resolve(modelString) {
    const [providerName, ...rest] = modelString.split(":");
    const model = rest.join(":") || undefined;
    if (!this.#cache.has(providerName)) this.#cache.set(providerName, this.#build(providerName));
    return { provider: this.#cache.get(providerName), model };
  }

  /** Ordered fallback chain used by the circuit breaker when the primary
   *  provider is open. Skips the provider already tried. */
  fallbackChain(excludeProvider) {
    return ["groq", "gemini", "huggingface"].filter((p) => p !== excludeProvider);
  }

  listAvailable() {
    return [
      { id: "groq:llama-3.1-8b-instant", label: "Groq · Llama 3.1 8B (fast)" },
      { id: "groq:llama-3.3-70b-versatile", label: "Groq · Llama 3.3 70B" },
      { id: "gemini:gemini-1.5-flash", label: "Gemini · 1.5 Flash" },
      { id: "gemini:gemini-1.5-pro", label: "Gemini · 1.5 Pro" },
      { id: "huggingface:meta-llama/Llama-3.2-3B-Instruct", label: "HF · Llama 3.2 3B" },
    ];
  }
}

export const ProviderFactory = new ProviderFactoryImpl();
