import axios from "axios";

function getUserId() {
  let id = localStorage.getItem("nexusllm_user_id");
  if (!id) {
    id = "user_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("nexusllm_user_id", id);
  }
  return id;
}

export const userId = getUserId();

// In dev, Vite's proxy (vite.config.js) forwards "/api" to localhost:5000,
// so the default "/api" works with no env var needed. In production the
// frontend and backend live on different domains (e.g. Vercel + Render),
// so set VITE_API_BASE_URL to your deployed backend's full URL,
// e.g. https://nexusllm-backend.onrender.com/api
const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";

export const api = axios.create({
  baseURL: API_BASE,
  headers: { "x-user-id": userId },
});

/** Consumes the SSE completion endpoint. `onToken` fires per chunk,
 *  `onDone` fires once with final metadata, `onError` on failure. */
export async function streamChat({ model, messages, temperature, maxTokens }, { onToken, onDone, onError }) {
  const res = await fetch(`${API_BASE}/chat/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-user-id": userId },
    body: JSON.stringify({ model, messages, temperature, maxTokens }),
  });

  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({ error: "Stream failed to start" }));
    onError?.(err.error || "Stream failed to start");
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split("\n\n");
    buffer = events.pop(); // last chunk may be incomplete

    for (const evt of events) {
      const lines = evt.split("\n");
      const eventLine = lines.find((l) => l.startsWith("event:"));
      const dataLine = lines.find((l) => l.startsWith("data:"));
      if (!eventLine || !dataLine) continue;

      const eventName = eventLine.replace("event:", "").trim();
      const data = JSON.parse(dataLine.replace("data:", "").trim());

      if (eventName === "token") onToken?.(data.chunk);
      else if (eventName === "done") onDone?.(data);
      else if (eventName === "error") onError?.(data.error, data.attemptedProviders);
    }
  }
}