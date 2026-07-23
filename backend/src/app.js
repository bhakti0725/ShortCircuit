import express from "express";
import cors from "cors";
import { requestLogger } from "./middleware/requestLogger.js";
import { errorHandler } from "./middleware/errorHandler.js";
import chatRoutes from "./routes/chatRoutes.js";
import templateRoutes from "./routes/templateRoutes.js";
import usageRoutes from "./routes/usageRoutes.js";
import ragRoutes from "./routes/ragRoutes.js";
import statusRoutes from "./routes/statusRoutes.js";

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "2mb" }));
  app.use(requestLogger);

  app.get("/api/health", (req, res) => res.json({ ok: true, service: "nexusllm-gateway" }));

  app.use("/api/chat", chatRoutes);
  app.use("/api/templates", templateRoutes);
  app.use("/api/usage", usageRoutes);
  app.use("/api/rag", ragRoutes);
  app.use("/api/status", statusRoutes);

  app.use((req, res) => res.status(404).json({ error: `No route for ${req.method} ${req.originalUrl}` }));
  app.use(errorHandler);

  return app;
}
