const NAV_ITEMS = [
  { id: "chat", label: "chat", hint: "gateway" },
  { id: "rag", label: "rag", hint: "retrieval" },
  { id: "templates", label: "templates", hint: "prompts" },
  { id: "usage", label: "usage", hint: "cost" },
];

export default function Sidebar({ active, onNavigate }) {
  return (
    <aside className="w-56 shrink-0 border-r border-line bg-panel flex flex-col">
      <div className="px-5 py-6 border-b border-line">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-phosphor shadow-glow" />
          <span className="font-mono text-sm font-semibold tracking-wide text-white">NexusLLM</span>
        </div>
        <p className="font-mono text-[11px] text-mist mt-1 pl-4.5">gateway v1.0.0</p>
      </div>

      <nav className="flex-1 py-4">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            className={`w-full text-left px-5 py-2.5 font-mono text-sm flex items-baseline justify-between group transition-colors ${
              active === item.id
                ? "text-phosphor bg-white/[0.03] border-l-2 border-phosphor"
                : "text-mist border-l-2 border-transparent hover:text-white hover:bg-white/[0.02]"
            }`}
          >
            <span>
              <span className="text-mist/50 mr-2">{active === item.id ? ">" : " "}</span>
              {item.label}
            </span>
            <span className="text-[10px] text-mist/40 group-hover:text-mist/70">{item.hint}</span>
          </button>
        ))}
      </nav>

      <div className="px-5 py-4 border-t border-line font-mono text-[10px] text-mist/50 leading-relaxed">
        strategy · factory
        <br />
        circuit-breaker · cache-aside
        <br />
        rate-limit · middleware
      </div>
    </aside>
  );
}
