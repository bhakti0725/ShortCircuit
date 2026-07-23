import { useState } from "react";
import { api } from "../api/client.js";

export default function RAGPanel() {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [docId, setDocId] = useState(null);
  const [docInfo, setDocInfo] = useState(null);
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState(null);

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post("/rag/upload", formData, { headers: { "Content-Type": "multipart/form-data" } });
      setDocId(res.data.docId);
      setDocInfo({ filename: file.name, chunks: res.data.chunkCount });
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleAsk() {
    if (!query.trim()) return;
    setAsking(true);
    setError(null);
    setAnswer(null);
    try {
      const res = await api.post("/rag/query", { query, docId });
      setAnswer(res.data);
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="flex-1 p-6 overflow-y-auto max-w-3xl mx-auto w-full space-y-6">
      <div className="border border-line bg-panel rounded p-4">
        <div className="font-mono text-xs text-mist mb-3 tracking-wider">1. INGEST DOCUMENT</div>
        <p className="font-mono text-[11px] text-mist/50 mb-3">
          .txt or .pdf → chunked → embedded (HF sentence-transformers) → stored for retrieval
        </p>
        <div className="flex items-center gap-3">
          <input
            type="file"
            accept=".txt,.md,.pdf"
            onChange={(e) => setFile(e.target.files[0])}
            className="font-mono text-xs text-mist/70 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-line file:bg-void file:text-mist file:font-mono file:text-xs hover:file:border-phosphor"
          />
          <button
            onClick={handleUpload}
            disabled={!file || uploading}
            className="px-4 py-1.5 rounded font-mono text-xs font-semibold bg-phosphor text-void disabled:opacity-40 hover:shadow-glow transition-shadow"
          >
            {uploading ? "embedding..." : "UPLOAD"}
          </button>
        </div>
        {docInfo && (
          <div className="mt-3 font-mono text-[11px] text-phosphor">
            ✓ {docInfo.filename} → {docInfo.chunks} chunks indexed (docId: {docId.slice(0, 8)}...)
          </div>
        )}
      </div>

      <div className="border border-line bg-panel rounded p-4">
        <div className="font-mono text-xs text-mist mb-3 tracking-wider">2. ASK</div>
        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAsk()}
            placeholder={docId ? "ask something about the uploaded doc..." : "upload a doc first, or ask across all docs"}
            className="flex-1 bg-void border border-line rounded px-3 py-2 font-mono text-xs text-white placeholder:text-mist/40 focus:border-phosphor outline-none"
          />
          <button
            onClick={handleAsk}
            disabled={asking}
            className="px-4 rounded font-mono text-xs font-semibold bg-signal text-void disabled:opacity-40"
          >
            {asking ? "..." : "ASK"}
          </button>
        </div>
      </div>

      {error && (
        <div className="border border-crimson/30 bg-crimson/[0.06] rounded p-3 font-mono text-xs text-crimson">error: {error}</div>
      )}

      {answer && (
        <div className="border border-line bg-panel rounded p-4 space-y-4">
          <div>
            <div className="font-mono text-[10px] text-phosphor tracking-wider mb-2">ANSWER</div>
            <div className="font-mono text-sm text-mist/90 whitespace-pre-wrap leading-relaxed">{answer.text}</div>
          </div>
          <div>
            <div className="font-mono text-[10px] text-signal tracking-wider mb-2">SOURCES</div>
            <div className="space-y-2">
              {answer.sources.map((s, i) => (
                <div key={i} className="border border-line rounded p-2 bg-void/50">
                  <div className="font-mono text-[10px] text-mist/50 mb-1">
                    [{i + 1}] {s.filename} · chunk #{s.chunkIndex} · score {s.score.toFixed(3)}
                  </div>
                  <div className="font-mono text-[11px] text-mist/60 line-clamp-2">{s.text}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
