import PromptTemplate from "../models/PromptTemplate.js";

export async function listTemplates(req, res, next) {
  try {
    const templates = await PromptTemplate.find({ isActive: true }).sort({ updatedAt: -1 });
    res.json(templates);
  } catch (err) {
    next(err);
  }
}

export async function getTemplateVersions(req, res, next) {
  try {
    const versions = await PromptTemplate.find({ name: req.params.name }).sort({ version: -1 });
    res.json(versions);
  } catch (err) {
    next(err);
  }
}

/** Creates a new version. If a template with this name already has an
 *  active version, that version is deactivated (versioning, not mutation). */
export async function upsertTemplate(req, res, next) {
  try {
    const { name, systemPrompt = "", userTemplate, variables = [], createdBy = "anonymous" } = req.body;
    if (!name || !userTemplate) return res.status(400).json({ error: "`name` and `userTemplate` are required" });

    const latest = await PromptTemplate.findOne({ name }).sort({ version: -1 });
    const nextVersion = latest ? latest.version + 1 : 1;

    if (latest) await PromptTemplate.updateMany({ name }, { isActive: false });

    const created = await PromptTemplate.create({
      name,
      version: nextVersion,
      systemPrompt,
      userTemplate,
      variables,
      isActive: true,
      createdBy,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
}

export async function deleteTemplate(req, res, next) {
  try {
    await PromptTemplate.deleteMany({ name: req.params.name });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
