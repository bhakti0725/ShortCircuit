import mongoose from "mongoose";

// Cache-aside store. `expiresAt` + the TTL index below means Mongo itself
// garbage-collects stale entries - no manual cleanup job needed.
const cacheEntrySchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true }, // hash of prompt+params
  response: { type: mongoose.Schema.Types.Mixed, required: true },
  provider: { type: String },
  model: { type: String },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
});

cacheEntrySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("CacheEntry", cacheEntrySchema);
