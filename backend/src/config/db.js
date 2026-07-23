import mongoose from "mongoose";

export async function connectDB() {
  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/nexusllm";
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log(`[db] connected -> ${uri}`);
  } catch (err) {
    console.error("[db] connection failed:", err.message);
    console.error(
      "[db] NexusLLM needs MongoDB running locally or a MONGO_URI to Atlas. " +
        "Install locally with `mongod` or use a free Atlas cluster."
    );
    process.exit(1);
  }
}
