import { useEffect, useState } from "react";
import { api } from "../api/client.js";

const EMPTY = { name: "", systemPrompt: "", userTemplate: "", variables: "" };

export default function TemplateManager() {
  const [templates, setTemplates] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  async function refresh() {
    const res = await api.get("/templates");
    setTemplates(res.data);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleSave() {
    if (!form.name || !form.userTemplate) return;
    setSaving(true);
    try {
      await api.post("/templates", {
        name: form.name,
        systemPrompt: form.systemPrompt,
        userTemplate: form.userTemplate,
        variables: form.variables.split(",").map((v) => v.trim()).filter(Boolean),
      });
      setForm(EMPTY);
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(name) {
    await api.delete(`/templates/${encodeURIComponent(name)}`);
    await refresh();
  }

  return (
    <div className="flex-1 p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="border border-line bg-panel rounded p-4 h-fit">
        <div className="font-mono text-xs text-mist mb-4 tracking-wider">NEW TEMPLATE VERSION</div>
        <div className="space-y-3">
          <input
            placeholder="template name (e.g. code-reviewer)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full bg-void border border-line rounded px-3 py-2 font-mono text-xs text-white placeholder:text-mist/40 focus:border-phosphor outline-none"
          />
          <textarea
            placeholder="system prompt (optional)"
            value={form.systemPrompt}
            onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })}
            rows={3}
            className="w-full bg-void border border-line rounded px-3 py-2 font-mono text-xs text-white placeholder:text-mist/40 focus:border-phosphor outline-none resize-none"
          />
          <textarea
            placeholder="user template - use {{variable}} placeholders"
            value={form.userTemplate}
            onChange={(e) => setForm({ ...form, userTemplate: e.target.value })}
            rows={4}
            className="w-full bg-void border border-line rounded px-3 py-2 font-mono text-xs text-white placeholder:text-mist/40 focus:border-phosphor outline-none resize-none"
          />
          <input
            placeholder="variable names, comma separated (e.g. code, language)"
            value={form.variables}
            onChange={(e) => setForm({ ...form, variables: e.target.value })}
            className="w-full bg-void border border-line rounded px-3 py-2 font-mono text-xs text-white placeholder:text-mist/40 focus:border-phosphor outline-none"
          />
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 rounded font-mono text-xs font-semibold bg-phosphor text-void disabled:opacity-40 hover:shadow-glow transition-shadow"
          >
            {saving ? "saving..." : "SAVE VERSION"}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <div className="font-mono text-xs text-mist tracking-wider px-1">ACTIVE TEMPLATES ({templates.length})</div>
        {templates.length === 0 && <div className="font-mono text-xs text-mist/40 px-1">none yet - create one on the left</div>}
        {templates.map((t) => (
          <div key={t._id} className="border border-line bg-panel rounded p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-sm text-white">{t.name}</span>
              <div className="flex items-center gap-3">
                <span className="font-mono text-[10px] text-signal">v{t.version}</span>
                <button onClick={() => handleDelete(t.name)} className="font-mono text-[10px] text-crimson hover:underline">
                  delete
                </button>
              </div>
            </div>
            {t.systemPrompt && <div className="font-mono text-[11px] text-mist/50 mb-1 line-clamp-2">sys: {t.systemPrompt}</div>}
            <div className="font-mono text-[11px] text-mist/70 line-clamp-3">{t.userTemplate}</div>
            {t.variables?.length > 0 && (
              <div className="mt-2 flex gap-1 flex-wrap">
                {t.variables.map((v) => (
                  <span key={v} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-signal/10 text-signal border border-signal/20">
                    {`{{${v}}}`}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
