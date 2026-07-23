import mongoose from "mongoose";

// Minimal user model - no auth/password flow implemented (out of scope),
// just a stable identity to key usage, rate limits and templates by.
// Frontend generates/stores a userId in localStorage on first load.
const userSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true },
    displayName: { type: String, default: "anonymous" },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
