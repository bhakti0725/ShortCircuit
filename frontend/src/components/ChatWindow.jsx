import { useEffect, useRef, useState } from "react";
import { api, streamChat } from "../api/client.js";
import ModelSelector from "./ModelSelector.jsx";
import MessageBubble from "./MessageBubble.jsx";
import SystemStatus from "./SystemStatus.jsx";

export default function ChatWindow() {
  const [models, setModels] = useState([]);
  const [model, setModel] = useState("groq:llama-3.1-8b-instant");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [streamMode, setStreamMode] = useState(true);
  const scrollRef = useRef(null);

  useEffect(() => {
    api.get("/status").then((res) => setModels(res.data.availableModels)).catch(() => {});
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function handleSend() {
    if (!input.trim() || busy) return;
    setError(null);
    const nextMessages = [...messages, { role: "user", content: input }];
    setMessages(nextMessages);
    setInput("");
    setBusy(true);

    const history = nextMessages.map(({ role, content }) => ({ role, content }));

    if (streamMode) {
      let assistantText = "";
      setMessages((m) => [...m, { role: "assistant", content: "", streaming: true }]);
      await streamChat(
        { model, messages: history },
        {
          onToken: (chunk) => {
            assistantText += chunk;
            setMessages((m) => {
              const copy = [...m];
              copy[copy.length - 1] = { role: "assistant", content: assistantText, streaming: true };
              return copy;
            });
          },
          onDone: (meta) => {
            setMessages((m) => {
              const copy = [...m];
              copy[copy.length - 1] = { role: "assistant", content: assistantText, meta, streaming: false };
              return copy;
            });
            setBusy(false);
          },
          onError: (msg) => {
            setError(msg);
            setMessages((m) => m.slice(0, -1));
            setBusy(false);
          },
        }
      );
    } else {
      try {
        const res = await api.post("/chat/completion", { model, messages: history });
        setMessages((m) => [...m, { role: "assistant", content: res.data.text, meta: res.data }]);
      } catch (e) {
        setError(e.response?.data?.error || e.message);
      } finally {
        setBusy(false);
      }
    }
  }

  return (
    <div className="flex-1 flex gap-4 p-6 min-h-0">
      <div className="flex-1 flex flex-col min-w-0 border border-line rounded bg-panel">
        <div className="flex items-center justify-between px-4 py-3 border-b border-line">
          <ModelSelector models={models} value={model} onChange={setModel} />
          <label className="flex items-center gap-2 font-mono text-[11px] text-mist/70 cursor-pointer">
            <input type="checkbox" checked={streamMode} onChange={(e) => setStreamMode(e.target.checked)} className="accent-phosphor" />
            stream (SSE)
          </label>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex items-center justify-center text-center">
              <div className="font-mono text-xs text-mist/40 leading-relaxed">
                $ send a prompt to route it through the gateway
                <br />
                strategy → cache-aside → circuit-breaker → provider
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <MessageBubble key={i} {...m} />
          ))}
        </div>

        {error && (
          <div className="px-4 py-2 border-t border-crimson/30 bg-crimson/[0.06] font-mono text-xs text-crimson">
            error: {error}
          </div>
        )}

        <div className="p-4 border-t border-line">
          <div className="flex gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="type a prompt · enter to send · shift+enter for newline"
              rows={2}
              className="flex-1 bg-void border border-line rounded px-3 py-2 font-mono text-sm text-white placeholder:text-mist/40 focus:border-phosphor outline-none resize-none"
            />
            <button
              onClick={handleSend}
              disabled={busy}
              className="px-5 rounded font-mono text-xs font-semibold tracking-wide bg-phosphor text-void disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-glow transition-shadow"
            >
              {busy ? "..." : "SEND ▸"}
            </button>
          </div>
        </div>
      </div>

      <div className="w-72 shrink-0">
        <SystemStatus />
      </div>
    </div>
  );
}
