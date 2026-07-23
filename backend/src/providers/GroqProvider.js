import axios from "axios";
import { LLMProvider } from "./LLMProvider.js";

const BASE_URL = "https://api.groq.com/openai/v1/chat/completions";

/**
 * Groq - OpenAI-compatible chat completions API, free tier, very fast
 * (LPU inference). Docs: https://console.groq.com/docs
 */
export class GroqProvider extends LLMProvider {
  name = "groq";

  constructor(apiKey) {
    super();
    this.apiKey = apiKey;
  }

  async complete({ messages, model = "llama-3.1-8b-instant", temperature = 0.7, maxTokens = 1024 }) {
    if (!this.apiKey) throw new Error("GROQ_API_KEY missing");
    const res = await axios.post(
      BASE_URL,
      { model, messages, temperature, max_tokens: maxTokens, stream: false },
      { headers: { Authorization: `Bearer ${this.apiKey}` }, timeout: 30000 }
    );
    const choice = res.data.choices[0];
    return {
      text: choice.message.content,
      promptTokens: res.data.usage?.prompt_tokens ?? this.estimateTokens(JSON.stringify(messages)),
      completionTokens: res.data.usage?.completion_tokens ?? this.estimateTokens(choice.message.content),
      raw: res.data,
    };
  }

  async stream({ messages, model = "llama-3.1-8b-instant", temperature = 0.7, maxTokens = 1024 }, onToken) {
    if (!this.apiKey) throw new Error("GROQ_API_KEY missing");
    const res = await axios.post(
      BASE_URL,
      { model, messages, temperature, max_tokens: maxTokens, stream: true },
      {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        responseType: "stream",
        timeout: 60000,
      }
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
}
