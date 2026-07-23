import axios from "axios";
import { LLMProvider } from "./LLMProvider.js";

/**
 * Hugging Face Inference - free tier, used here as a third fallback
 * strategy (chat) and as the embedding backend for RAG.
 *
 * NOTE: HF fully retired the old `api-inference.huggingface.co` domain in
 * favor of a unified `router.huggingface.co` endpoint. The router exposes
 * an OpenAI-compatible chat completions API, which is why this provider's
 * complete()/stream() now look almost identical to GroqProvider's.
 * Docs: https://huggingface.co/docs/inference-providers
 */
const CHAT_URL = "https://router.huggingface.co/v1/chat/completions";
const EMBED_BASE = "https://router.huggingface.co/hf-inference/models";

export class HFProvider extends LLMProvider {
  name = "huggingface";

  constructor(apiKey) {
    super();
    this.apiKey = apiKey;
  }

  #resolveModelId(model) {
    return model.includes(":") ? model : `${model}:hf-inference`;
  }

  async complete({ messages, model = "meta-llama/Llama-3.2-3B-Instruct", temperature = 0.7, maxTokens = 512 }) {
    if (!this.apiKey) throw new Error("HF_API_KEY missing");
    const res = await axios.post(
      CHAT_URL,
      { model: this.#resolveModelId(model), messages, temperature, max_tokens: maxTokens, stream: false },
      { headers: { Authorization: `Bearer ${this.apiKey}` }, timeout: 45000 }
    );
    const choice = res.data.choices[0];
    return {
      text: choice.message.content,
      promptTokens: res.data.usage?.prompt_tokens ?? this.estimateTokens(JSON.stringify(messages)),
      completionTokens: res.data.usage?.completion_tokens ?? this.estimateTokens(choice.message.content),
      raw: res.data,
    };
  }

  async stream({ messages, model = "meta-llama/Llama-3.2-3B-Instruct", temperature = 0.7, maxTokens = 512 }, onToken) {
    if (!this.apiKey) throw new Error("HF_API_KEY missing");
    const res = await axios.post(
      CHAT_URL,
      { model: this.#resolveModelId(model), messages, temperature, max_tokens: maxTokens, stream: true },
      { headers: { Authorization: `Bearer ${this.apiKey}` }, responseType: "stream", timeout: 60000 }
    );

    let completionText = "";
    await new Promise((resolve, reject) => {
      res.data.on("data", (chunk) => {
        const lines = chunk.toString().split("\n").filter((l) => l.trim().startsWith("data:"));
        for (const line of lines) {
          const payload = line.replace(/^data:\s*/, "");
          if (payload === "[DONE]") continue;
          try {
            const json = JSON.parse(payload);
            const delta = json.choices?.[0]?.delta?.content;
            if (delta) {
              completionText += delta;
              onToken(delta);
            }
          } catch {
            /* ignore partial JSON */
          }
        }
      });
      res.data.on("end", resolve);
      res.data.on("error", reject);
    });

    return {
      promptTokens: this.estimateTokens(JSON.stringify(messages)),
      completionTokens: this.estimateTokens(completionText),
    };
  }

  async embed(text, model = "sentence-transformers/all-MiniLM-L6-v2") {
    if (!this.apiKey) throw new Error("HF_API_KEY missing");
    const url = `${EMBED_BASE}/${model}/pipeline/feature-extraction`;
    const res = await axios.post(
      url,
      { inputs: text, options: { wait_for_model: true } },
      { headers: { Authorization: `Bearer ${this.apiKey}` }, timeout: 30000 }
    );
    let vec = res.data;
    if (Array.isArray(vec[0])) {
      const dims = vec[0].length;
      const pooled = new Array(dims).fill(0);
      for (const row of vec) for (let i = 0; i < dims; i++) pooled[i] += row[i] / vec.length;
      vec = pooled;
    }
    return vec;
  }
}