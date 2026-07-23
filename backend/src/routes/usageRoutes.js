import { Router } from "express";
import { getUsageSummary, getRecentLogs } from "../controllers/usageController.js";

const router = Router();

router.get("/summary", getUsageSummary);
router.get("/logs", getRecentLogs);

export default router;
