import { runCompletion, runStreamingCompletion } from "../services/MiddlewareChain.js";
import PromptTemplate from "../models/PromptTemplate.js";

function fillTemplate(template, vars = {}) {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => (key in vars ? vars[key] : `{{${key}}}`));
}

/** Optionally expand a stored prompt template into the message list before
 *  it reaches the provider. `templateName` + `templateVars` are optional -
 *  plain `messages` still works for a raw chat request. */
async function resolveMessages({ messages, templateName, templateVars }) {
  if (!templateName) return messages;
  const template = await PromptTemplate.findOne({ name: templateName, isActive: true }).sort({ version: -1 });
  if (!template) throw new Error(`No active prompt template named "${templateName}"`);

  const filled = [];
  if (template.systemPrompt) filled.push({ role: "system", content: fillTemplate(template.systemPrompt, templateVars) });
  filled.push({ role: "user", content: fillTemplate(template.userTemplate, templateVars) });
  return [...filled, ...(messages || [])];
}

export async function postCompletion(req, res, next) {
  try {
    const userId = req.headers["x-user-id"] || req.body.userId || "anonymous";
    const { model, messages, templateName, templateVars, temperature, maxTokens, useCache } = req.body;
    if (!model) return res.status(400).json({ error: "`model` is required, e.g. groq:llama-3.1-8b-instant" });

    const resolvedMessages = await resolveMessages({ messages, templateName, templateVars });
    if (!resolvedMessages?.length) return res.status(400).json({ error: "`messages` is required" });

    const result = await runCompletion({
      userId,
      modelString: model,
      messages: resolvedMessages,
      temperature,
      maxTokens,
      useCache: useCache !== false,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function streamCompletion(req, res, next) {
  try {
    const userId = req.headers["x-user-id"] || req.query.userId || "anonymous";
    const { model, messages, templateName, templateVars, temperature, maxTokens } = req.body;
    if (!model) return res.status(400).json({ error: "`model` is required" });

    const resolvedMessages = await resolveMessages({ messages, templateName, templateVars });
    if (!resolvedMessages?.length) return res.status(400).json({ error: "`messages` is required" });

    res.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.flushHeaders();

    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

    try {
      const meta = await runStreamingCompletion({
        userId,
        modelString: model,
        messages: resolvedMessages,
        temperature,
        maxTokens,
        onToken: (chunk) => send("token", { chunk }),
      });
      send("done", meta);
    } catch (err) {
      send("error", { error: err.message, attemptedProviders: err.attemptedProviders });
    } finally {
      res.end();
    }
  } catch (err) {
    next(err);
  }
}
