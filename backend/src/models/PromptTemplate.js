import mongoose from "mongoose";

// Prompt templates with versioning: every edit creates a new version
// document rather than mutating in place, so old versions stay reproducible.
const promptTemplateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    version: { type: Number, required: true, default: 1 },
    systemPrompt: { type: String, default: "" },
    userTemplate: { type: String, required: true }, // supports {{variable}} placeholders
    variables: [{ type: String }],
    isActive: { type: Boolean, default: true }, // latest active version for `name`
    createdBy: { type: String, default: "anonymous" },
  },
  { timestamps: true }
);

promptTemplateSchema.index({ name: 1, version: 1 }, { unique: true });

export default mongoose.model("PromptTemplate", promptTemplateSchema);
