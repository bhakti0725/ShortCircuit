export default function MessageBubble({ role, content, meta, streaming }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[75%] ${isUser ? "order-2" : ""}`}>
        <div className="flex items-center gap-2 mb-1 px-1">
          <span className={`font-mono text-[10px] uppercase tracking-wider ${isUser ? "text-signal" : "text-phosphor"}`}>
            {isUser ? "you" : "assistant"}
          </span>
          {meta && (
            <span className="font-mono text-[10px] text-mist/40">
              {meta.provider}:{meta.model} · {meta.cacheHit ? "cache hit" : `${meta.latencyMs}ms`}
            </span>
          )}
        </div>
        <div
          className={`rounded px-4 py-3 font-mono text-sm leading-relaxed whitespace-pre-wrap border ${
            isUser
              ? "bg-signal/[0.06] border-signal/20 text-white"
              : "bg-white/[0.02] border-line text-mist/90"
          }`}
        >
          {content}
          {streaming && <span className="caret" />}
        </div>
      </div>
    </div>
  );
}
