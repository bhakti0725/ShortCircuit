import mongoose from "mongoose";

// Rough free-tier cost estimates, USD per 1K tokens, for dashboard purposes
// only - not billing-accurate. Swap in real pricing if you go paid tier.
export const COST_PER_1K = {
  groq: { prompt: 0.00005, completion: 0.00008 },
  gemini: { prompt: 0.000075, completion: 0.0003 },
  huggingface: { prompt: 0, completion: 0 },
};

const usageLogSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    provider: { type: String, required: true },
    model: { type: String, required: true },
    promptTokens: { type: Number, required: true },
    completionTokens: { type: Number, required: true },
    totalTokens: { type: Number, required: true },
    estimatedCostUsd: { type: Number, required: true },
    cacheHit: { type: Boolean, default: false },
    latencyMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model("UsageLog", usageLogSchema);
