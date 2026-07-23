import { useEffect, useState } from "react";
import { api } from "../api/client.js";

const STATE_STYLES = {
  CLOSED: { color: "text-phosphor", dot: "bg-phosphor", label: "closed", glow: "shadow-glow" },
  HALF_OPEN: { color: "text-amber", dot: "bg-amber", label: "half-open", glow: "" },
  OPEN: { color: "text-crimson", dot: "bg-crimson", label: "open", glow: "" },
};

/**
 * This panel is the app's signature element: it's a live readout of the
 * exact CircuitBreaker state machine running on the server for each
 * provider, polled every 4s. It's not decorative - it's the LLD pattern
 * made visible, which is the whole point of this project.
 */
export default function SystemStatus() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    async function poll() {
      try {
        const res = await api.get("/status");
        if (alive) {
          setStatus(res.data);
          setError(null);
        }
      } catch (e) {
        if (alive) setError("status endpoint unreachable");
      }
    }
    poll();
    const interval = setInterval(poll, 4000);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="border border-line bg-panel rounded crt-texture">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-line">
        <span className="font-mono text-xs text-mist tracking-wider">SYSTEM STATUS</span>
        <span className="font-mono text-[10px] text-mist/50">poll: 4s</span>
      </div>

      {error && <div className="px-4 py-3 font-mono text-xs text-crimson">{error}</div>}

      {!error && !status && (
        <div className="px-4 py-3 font-mono text-xs text-mist/60">connecting<span className="caret" /></div>
      )}

      {status && (
        <div className="divide-y divide-line">
          {status.breakers.map((b) => {
            const style = STATE_STYLES[b.state] || STATE_STYLES.CLOSED;
            const configured = status.configuredProviders[b.name];
            return (
              <div key={b.name} className="px-4 py-3 flex items-center gap-3">
                <span className={`w-2 h-2 rounded-full ${style.dot} ${style.glow} ${b.state === "CLOSED" ? "" : "animate-pulse"}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono text-sm text-white truncate">{b.name}</span>
                    <span className={`font-mono text-[11px] uppercase ${style.color}`}>{style.label}</span>
                  </div>
                  <div className="font-mono text-[10px] text-mist/50 mt-0.5">
                    {configured ? (
                      <>
                        {b.totalCalls} calls · {b.failureCount} fail
                        {b.willRetryAt && ` · retry ${new Date(b.willRetryAt).toLocaleTimeString()}`}
                      </>
                    ) : (
                      <span className="text-mist/40">no api key configured</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          <div className="px-4 py-3 flex items-center justify-between">
            <span className="font-mono text-[11px] text-mist">rate bucket</span>
            <span className="font-mono text-[11px] text-signal">
              {status.rateLimit.tokens}/{status.rateLimit.capacity}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
