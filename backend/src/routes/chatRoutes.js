import { Router } from "express";
import { postCompletion, streamCompletion } from "../controllers/chatController.js";
import { rateLimitMiddleware } from "../middleware/rateLimitMiddleware.js";

const router = Router();

router.post("/completion", rateLimitMiddleware, postCompletion);
router.post("/stream", rateLimitMiddleware, streamCompletion);

export default router;
