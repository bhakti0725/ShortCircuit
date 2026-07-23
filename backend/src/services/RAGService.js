import { v4 as uuidv4 } from "uuid";
import { HFProvider } from "../providers/HFProvider.js";
import DocumentChunk from "../models/DocumentChunk.js";

const embedder = new HFProvider(process.env.HF_API_KEY);

/** Simple fixed-size sliding-window chunker with overlap, word-based so we
 *  don't split mid-sentence too aggressively. */
function chunkText(text, { chunkSize = 220, overlap = 40 } = {}) {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks = [];
  let start = 0;
  while (start < words.length) {
    const end = Math.min(start + chunkSize, words.length);
    chunks.push(words.slice(start, end).join(" "));
    if (end === words.length) break;
    start = end - overlap;
  }
  return chunks;
}

function cosineSimilarity(a, b) {
  let dot = 0,
    normA = 0,
    normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

class RAGServiceImpl {
  /** Chunk, embed (HF free feature-extraction model), and persist a
   *  document. Returns the docId used to scope retrieval later. */
  async ingest({ text, filename, uploadedBy = "anonymous" }) {
    const docId = uuidv4();
    const chunks = chunkText(text);

    // Embed sequentially to stay comfortably within HF's free rate limits.
    const rows = [];
    for (let i = 0; i < chunks.length; i++) {
      const embedding = await embedder.embed(chunks[i]);
      rows.push({ docId, filename, chunkIndex: i, text: chunks[i], embedding, uploadedBy });
    }
    await DocumentChunk.insertMany(rows);
    return { docId, chunkCount: rows.length };
  }

  /** Top-k retrieval via in-process cosine similarity scan. Fine for the
   *  scale of chunks a demo project accumulates; swap for a vector index
   *  (Atlas Vector Search, pgvector, etc.) if this needs to scale up. */
  async retrieve({ query, docId, topK = 4 }) {
    const queryEmbedding = await embedder.embed(query);
    const filter = docId ? { docId } : {};
    const candidates = await DocumentChunk.find(filter).lean();

    const scored = candidates
      .map((c) => ({ ...c, score: cosineSimilarity(queryEmbedding, c.embedding) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    return scored.map(({ text, filename, chunkIndex, score }) => ({ text, filename, chunkIndex, score }));
  }

  buildContextBlock(chunks) {
    return chunks.map((c, i) => `[${i + 1}] (${c.filename} #${c.chunkIndex})\n${c.text}`).join("\n\n");
  }
}

export const RAGService = new RAGServiceImpl();
