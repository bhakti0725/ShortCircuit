import { useState } from "react";
import Sidebar from "./components/Sidebar.jsx";
import ChatWindow from "./components/ChatWindow.jsx";
import UsageDashboard from "./components/UsageDashboard.jsx";
import TemplateManager from "./components/TemplateManager.jsx";
import RAGPanel from "./components/RAGPanel.jsx";

const TITLES = {
  chat: { title: "chat", sub: "route a prompt through the gateway" },
  rag: { title: "retrieval", sub: "upload a doc, ask grounded questions" },
  templates: { title: "prompt templates", sub: "versioned, variable-driven prompts" },
  usage: { title: "usage", sub: "tokens, cost, cache hit rate" },
};

export default function App() {
  const [view, setView] = useState("chat");
  const { title, sub } = TITLES[view];

  return (
    <div className="h-screen w-screen flex bg-void text-mist overflow-hidden">
      <Sidebar active={view} onNavigate={setView} />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="border-b border-line px-6 py-4 flex items-baseline justify-between shrink-0">
          <div>
            <h1 className="font-mono text-sm text-white tracking-wide">
              <span className="text-phosphor">$</span> {title}
            </h1>
            <p className="font-mono text-[11px] text-mist/50 mt-0.5">{sub}</p>
          </div>
          <span className="font-mono text-[10px] text-mist/40">nexus://gateway</span>
        </header>

        <div className="flex-1 flex min-h-0">
          {view === "chat" && <ChatWindow />}
          {view === "usage" && <UsageDashboard />}
          {view === "templates" && <TemplateManager />}
          {view === "rag" && <RAGPanel />}
        </div>
      </div>
    </div>
  );
}
