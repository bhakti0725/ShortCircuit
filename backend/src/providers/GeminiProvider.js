import axios from "axios";
import { LLMProvider } from "./LLMProvider.js";

/**
 * Google Gemini - free tier via AI Studio API key.
 * Docs: https://ai.google.dev/gemini-api/docs
 */
export class GeminiProvider extends LLMProvider {
  name = "gemini";

  constructor(apiKey) {
    super();
    this.apiKey = apiKey;
  }

  // Gemini uses "user"/"model" roles and a different message shape, so we
  // translate the common OpenAI-style {role, content} messages here. This
  // translation layer is exactly why the Strategy pattern earns its keep -
  // callers never see this mess.
  #toGeminiContents(messages) {
    const systemMsgs = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
    const turns = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
    if (systemMsgs && turns.length) {
      turns[0].parts[0].text = `${systemMsgs}\n\n${turns[0].parts[0].text}`;
    }
    return turns;
  }

  async complete({ messages, model = "gemini-flash-latest", temperature = 0.7, maxTokens = 1024 }) {
    if (!this.apiKey) throw new Error("GEMINI_API_KEY missing");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.apiKey}`;
    const res = await axios.post(
      url,
      {
        contents: this.#toGeminiContents(messages),
        generationConfig: { temperature, maxOutputTokens: maxTokens },
      },
      { timeout: 30000 }
    );
    const text = res.data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
    const usage = res.data.usageMetadata;
    return {
      text,
      promptTokens: usage?.promptTokenCount ?? this.estimateTokens(JSON.stringify(messages)),
      completionTokens: usage?.candidatesTokenCount ?? this.estimateTokens(text),
      raw: res.data,
    };
  }

  async stream({ messages, model = "gemini-flash-latest", temperature = 0.7, maxTokens = 1024 }, onToken) {
    if (!this.apiKey) throw new Error("GEMINI_API_KEY missing");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${this.apiKey}`;
    const res = await axios.post(
      url,
      {
        contents: this.#toGeminiContents(messages),
        generationConfig: { temperature, maxOutputTokens: maxTokens },
      },
      { responseType: "stream", timeout: 60000 }
    );

    let completionText = "";
    await new Promise((resolve, reject) => {
      res.data.on("data", (chunk) => {
        const lines = chunk.toString().split("\n").filter((l) => l.trim().startsWith("data:"));
        for (const line of lines) {
          const payload = line.replace(/^data:\s*/, "");
          try {
            const json = JSON.parse(payload);
            const delta = json.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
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
