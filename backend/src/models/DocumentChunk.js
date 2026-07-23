import mongoose from "mongoose";

// RAG store: each row is one chunk of an uploaded document plus its
// embedding vector. Retrieval does an in-process cosine similarity scan
// (see RAGService) rather than a dedicated vector DB - fine at the scale
// a demo/portfolio project runs at, and swappable later.
const documentChunkSchema = new mongoose.Schema(
  {
    docId: { type: String, required: true, index: true },
    filename: { type: String, required: true },
    chunkIndex: { type: Number, required: true },
    text: { type: String, required: true },
    embedding: { type: [Number], required: true },
    uploadedBy: { type: String, default: "anonymous" },
  },
  { timestamps: true }
);

export default mongoose.model("DocumentChunk", documentChunkSchema);
