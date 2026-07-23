import { Router } from "express";
import {
  listTemplates,
  getTemplateVersions,
  upsertTemplate,
  deleteTemplate,
} from "../controllers/templateController.js";

const router = Router();

router.get("/", listTemplates);
router.get("/:name/versions", getTemplateVersions);
router.post("/", upsertTemplate);
router.delete("/:name", deleteTemplate);

export default router;
