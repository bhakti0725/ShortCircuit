import { pipeline, env } from "@huggingface/transformers";

/**
 * Runs the sentence-embedding model inside this Node process (ONNX via
 * transformers.js) instead of calling a hosted inference API. Same model the
 * HF API served before (all-MiniLM-L6-v2, 384 dims), so chunks already stored
 * in Mongo stay comparable. No API key, no per-month quota.
 *
 * The model (~23 MB, 8-bit quantized) is downloaded once on first use and
 * cached on disk; the pipeline is loaded lazily and shared across requests.
 */
const MODEL_ID = process.env.EMBED_MODEL || "Xenova/all-MiniLM-L6-v2";

env.allowLocalModels = false;
if (process.env.TRANSFORMERS_CACHE_DIR) env.cacheDir = process.env.TRANSFORMERS_CACHE_DIR;

let extractorPromise = null;

function getExtractor() {
  if (!extractorPromise) {
    console.log(`[embed] loading ${MODEL_ID} (first use, may take a few seconds)`);
    extractorPromise = pipeline("feature-extraction", MODEL_ID, { dtype: "q8" }).catch((err) => {
      extractorPromise = null; // allow a retry on the next request
      throw err;
    });
  }
  return extractorPromise;
}

export async function embed(text) {
  const extractor = await getExtractor();
  const output = await extractor(text, { pooling: "mean", normalize: true });
  return Array.from(output.data);
}

