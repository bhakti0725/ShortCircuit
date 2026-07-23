import { useEffect, useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar } from "recharts";
import { api } from "../api/client.js";

function StatCard({ label, value, accent = "text-white" }) {
  return (
    <div className="border border-line bg-panel rounded px-4 py-3">
      <div className="font-mono text-[10px] text-mist/50 uppercase tracking-wider">{label}</div>
      <div className={`font-mono text-2xl font-semibold mt-1 ${accent}`}>{value}</div>
    </div>
  );
}

export default function UsageDashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get("/usage/summary").then((res) => setData(res.data));
    const interval = setInterval(() => api.get("/usage/summary").then((res) => setData(res.data)), 8000);
    return () => clearInterval(interval);
  }, []);

  if (!data) return <div className="p-6 font-mono text-xs text-mist/50">loading usage data<span className="caret" /></div>;

  const { totals, byProvider, timeline } = data;
  const cacheRate = totals.totalRequests ? Math.round((totals.cacheHits / totals.totalRequests) * 100) : 0;

  return (
    <div className="flex-1 p-6 overflow-y-auto space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="requests" value={totals.totalRequests} />
        <StatCard label="tokens" value={totals.totalTokens.toLocaleString()} accent="text-signal" />
        <StatCard label="est. cost" value={`$${totals.totalCostUsd.toFixed(4)}`} accent="text-phosphor" />
        <StatCard label="cache hit rate" value={`${cacheRate}%`} accent="text-amber" />
      </div>

      <div className="border border-line bg-panel rounded p-4">
        <div className="font-mono text-xs text-mist mb-4 tracking-wider">TOKENS / DAY</div>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={timeline}>
            <CartesianGrid stroke="#1c2028" strokeDasharray="3 3" />
            <XAxis dataKey="_id" stroke="#8b93a1" fontSize={11} fontFamily="JetBrains Mono" />
            <YAxis stroke="#8b93a1" fontSize={11} fontFamily="JetBrains Mono" />
            <Tooltip contentStyle={{ background: "#0e1015", border: "1px solid #1c2028", fontFamily: "JetBrains Mono", fontSize: 12 }} />
            <Line type="monotone" dataKey="tokens" stroke="#39ff88" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="border border-line bg-panel rounded p-4">
        <div className="font-mono text-xs text-mist mb-4 tracking-wider">REQUESTS BY PROVIDER</div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={byProvider}>
            <CartesianGrid stroke="#1c2028" strokeDasharray="3 3" />
            <XAxis dataKey="_id" stroke="#8b93a1" fontSize={11} fontFamily="JetBrains Mono" />
            <YAxis stroke="#8b93a1" fontSize={11} fontFamily="JetBrains Mono" />
            <Tooltip contentStyle={{ background: "#0e1015", border: "1px solid #1c2028", fontFamily: "JetBrains Mono", fontSize: 12 }} />
            <Bar dataKey="requests" fill="#39d0ff" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
