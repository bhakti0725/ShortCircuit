import { Router } from "express";
import multer from "multer";
import { uploadDocument, ragQuery } from "../controllers/ragController.js";
import { rateLimitMiddleware } from "../middleware/rateLimitMiddleware.js";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const router = Router();

router.post("/upload", upload.single("file"), uploadDocument);
router.post("/query", rateLimitMiddleware, ragQuery);

export default router;
