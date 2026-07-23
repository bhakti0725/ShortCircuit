export default function ModelSelector({ models, value, onChange }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-[11px] text-mist/60">model</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-void border border-line rounded px-3 py-1.5 font-mono text-xs text-white focus:border-phosphor outline-none"
      >
        {models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
    </div>
  );
}
