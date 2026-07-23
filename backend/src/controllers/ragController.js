import { RAGService } from "../services/RAGService.js";
import { runCompletion } from "../services/MiddlewareChain.js";

export async function uploadDocument(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded (field name: `file`)" });

    let text;
    if (req.file.mimetype === "application/pdf") {
      const { default: pdfParse } = await import("pdf-parse");
      const parsed = await pdfParse(req.file.buffer);
      text = parsed.text;
    } else {
      text = req.file.buffer.toString("utf-8");
    }

    if (!text?.trim()) return res.status(400).json({ error: "Could not extract any text from the file" });

    const userId = req.headers["x-user-id"] || "anonymous";
    const result = await RAGService.ingest({ text, filename: req.file.originalname, uploadedBy: userId });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

/** RAG chat: retrieve top-k chunks for the query, inject them as context,
 *  then run the normal completion pipeline (still gets caching, circuit
 *  breaker, failover, usage tracking - RAG is additive, not a separate path). */
export async function ragQuery(req, res, next) {
  try {
    const userId = req.headers["x-user-id"] || req.body.userId || "anonymous";
    const { query, docId, model = "groq:llama-3.1-8b-instant", topK = 4 } = req.body;
    if (!query) return res.status(400).json({ error: "`query` is required" });

    const chunks = await RAGService.retrieve({ query, docId, topK });
    const context = RAGService.buildContextBlock(chunks);

    const messages = [
      {
        role: "system",
        content:
          "Answer using only the numbered context excerpts below. Cite sources like [1], [2]. " +
          "If the answer isn't in the context, say so plainly.\n\n" + context,
      },
      { role: "user", content: query },
    ];

    const result = await runCompletion({ userId, modelString: model, messages, useCache: true });
    res.json({ ...result, sources: chunks });
  } catch (err) {
    next(err);
  }
}
