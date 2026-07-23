import { Router } from "express";
import { getSystemStatus } from "../controllers/statusController.js";

const router = Router();

router.get("/", getSystemStatus);

export default router;
