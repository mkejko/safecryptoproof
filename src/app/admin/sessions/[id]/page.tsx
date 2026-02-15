"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Timeline from "@/components/Timeline";
import TransactionView from "@/components/TransactionView";
import RiskPanel from "@/components/RiskPanel";
import { calculateRisk } from "@/lib/risk";
import ReplayControls from "@/components/ReplayControls";
import JsonViewer from "@/components/JsonViewer";
import QRCode from "@/components/QRCode";

type Session = {
  id: string;
  publicSlug: string;
  title: string;
  notes: string | null;
  status: string;
  watchedAddress: string | null;
  chainId: number;
  createdAt: string;
  updatedAt: string;
};

type SessionEvent = {
  id: string;
  ts: string;
  kind: string;
  step: number;
  payloadJson: string | null;
  decodedJson: string | null;
};

type Transaction = {
  id: string;
  txHash: string;
  status: string;
  from: string;
  to: string | null;
  value: string;
  input: string | null;
  blockNumber: number | null;
  minedAt: string | null;
  confirmations: number;
  decodedJson: string | null;
  logEvents: any[];
};

const STATUS_COLORS: Record<string, string> = {
  CREATED: "text-zinc-400",
  CONNECTED: "text-blue-400",
  MONITORING: "text-emerald-400",
  PAUSED: "text-yellow-400",
  COMPLETED: "text-zinc-500",
};

export default function AdminSessionDetail() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [session, setSession] = useState<Session | null>(null);
  const [events, setEvents] = useState<SessionEvent[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SessionEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [watchInput, setWatchInput] = useState("");
  const [labelAddr, setLabelAddr] = useState("");
  const [labelText, setLabelText] = useState("");
  const [labelCat, setLabelCat] = useState("dex");
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<{ hash: string } | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval>>();

  const fetchSession = useCallback(async () => {
    try {
      const r = await fetch(`/api/sessions/${id}`);
      if (!r.ok) throw new Error("Failed to load session");
      const data = await r.json();
      setSession(data.session);
      setTransactions(data.transactions || []);
    } catch (e: any) {
      setError(e.message);
    }
  }, [id]);

  const fetchEvents = useCallback(async () => {
    try {
      const r = await fetch(`/api/sessions/${id}/events`);
      if (!r.ok) return;
      const data = await r.json();
      const all: SessionEvent[] = data.events || [];
      setEvents(all.filter((e) => e.kind !== "SECURITY_BLOCKED"));
      setSecurityEvents(all.filter((e) => e.kind === "SECURITY_BLOCKED"));
    } catch {}
  }, [id]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchSession(), fetchEvents()]).finally(() => setLoading(false));
    pollRef.current = setInterval(() => {
      fetchSession();
      fetchEvents();
    }, 5000);
    return () => clearInterval(pollRef.current);
  }, [fetchSession, fetchEvents]);

  const setWatchedAddress = async () => {
    if (!watchInput.match(/^0x[a-fA-F0-9]{40}$/)) {
      alert("Invalid Ethereum address");
      return;
    }
    const r = await fetch(`/api/sessions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ watchedAddress: watchInput.toLowerCase() }),
    });
    if (r.ok) {
      setWatchInput("");
      fetchSession();
    }
  };

  const toggleMonitoring = async (action: "start" | "stop") => {
    await fetch(`/api/sessions/${id}/watch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    fetchSession();
  };

  const completeSession = async () => {
    await fetch(`/api/sessions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "COMPLETED" }),
    });
    fetchSession();
  };

  const addLabel = async () => {
    if (!labelAddr.match(/^0x[a-fA-F0-9]{40}$/) || !labelText) return;
    await fetch("/api/labels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chainId: session?.chainId || 1,
        address: labelAddr.toLowerCase(),
        label: labelText,
        category: labelCat,
      }),
    });
    setLabelAddr("");
    setLabelText("");
  };

  const exportReport = async () => {
    setExporting(true);
    try {
      const r = await fetch(`/api/sessions/${id}/export`, { method: "POST" });
      if (r.ok) {
        const data = await r.json();
        setExportResult(data);
      }
    } finally {
      setExporting(false);
    }
  };

  const downloadReport = async () => {
    const r = await fetch(`/api/sessions/${id}/export`, { method: "POST" });
    if (!r.ok) return;
    const data = await r.json();
    const blob = new Blob([JSON.stringify(data.report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report-${session?.publicSlug || id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="animate-pulse text-emerald-400 text-lg">Loading session...</div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-red-400">{error || "Session not found"}</div>
      </div>
    );
  }

  const publicUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/s/${session.publicSlug}`;
  const tabs = ["overview", "events", "transactions", "security", "replay", "export"];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/admin")}
              className="text-zinc-400 hover:text-white text-sm"
            >
              ← Back
            </button>
            <h1 className="text-lg font-semibold">{session.title}</h1>
            <span className={`text-xs font-mono ${STATUS_COLORS[session.status]}`}>
              {session.status}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span>Slug: {session.publicSlug}</span>
            <span>|</span>
            <span>Chain: {session.chainId}</span>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Tab Navigation */}
        <div className="flex gap-1 mb-6 overflow-x-auto border-b border-zinc-800 pb-px">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`px-4 py-2 text-sm capitalize whitespace-nowrap transition-colors ${
                activeTab === t
                  ? "text-emerald-400 border-b-2 border-emerald-400"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {t}
              {t === "security" && securityEvents.length > 0 && (
                <span className="ml-1 bg-red-500/20 text-red-400 text-xs px-1.5 py-0.5 rounded-full">
                  {securityEvents.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Session Info */}
            <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-5">
              <h2 className="text-sm font-semibold text-zinc-400 mb-3">Session Info</h2>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Title</dt>
                  <dd>{session.title}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Status</dt>
                  <dd className={STATUS_COLORS[session.status]}>{session.status}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Watched</dt>
                  <dd className="font-mono text-xs">
                    {session.watchedAddress || <span className="text-zinc-600">Not set</span>}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Created</dt>
                  <dd>{new Date(session.createdAt).toLocaleString()}</dd>
                </div>
                {session.notes && (
                  <div className="pt-2 border-t border-zinc-800">
                    <dt className="text-zinc-500 mb-1">Notes</dt>
                    <dd className="text-zinc-300">{session.notes}</dd>
                  </div>
                )}
              </dl>
            </div>

            {/* QR + Public URL */}
            <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-5">
              <h2 className="text-sm font-semibold text-zinc-400 mb-3">Public URL &amp; QR</h2>
              <div className="flex flex-col items-center gap-3">
                <QRCode value={publicUrl} size={160} />
                <a
                  href={publicUrl}
                  target="_blank"
                  className="text-emerald-400 text-xs font-mono hover:underline break-all"
                >
                  {publicUrl}
                </a>
                <button
                  onClick={() => navigator.clipboard.writeText(publicUrl)}
                  className="text-xs bg-zinc-800 px-3 py-1 rounded hover:bg-zinc-700"
                >
                  Copy URL
                </button>
              </div>
            </div>

            {/* Controls */}
            <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-5">
              <h2 className="text-sm font-semibold text-zinc-400 mb-3">Controls</h2>

              {/* Set Watch Address */}
              <div className="mb-4">
                <label className="text-xs text-zinc-500 block mb-1">Set Watched Address</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="0x..."
                    value={watchInput}
                    onChange={(e) => setWatchInput(e.target.value)}
                    className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-3 py-1.5 text-sm font-mono"
                  />
                  <button
                    onClick={setWatchedAddress}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm px-4 py-1.5 rounded"
                  >
                    Set
                  </button>
                </div>
              </div>

              {/* Monitoring Toggle */}
              <div className="flex gap-2 mb-4">
                {session.status === "MONITORING" ? (
                  <button
                    onClick={() => toggleMonitoring("stop")}
                    className="bg-yellow-600 hover:bg-yellow-700 text-sm px-4 py-2 rounded flex-1"
                  >
                    ⏸ Pause Monitoring
                  </button>
                ) : (
                  <button
                    onClick={() => toggleMonitoring("start")}
                    disabled={!session.watchedAddress}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-sm px-4 py-2 rounded flex-1"
                  >
                    ▶ Start Monitoring
                  </button>
                )}
                {session.status !== "COMPLETED" && (
                  <button
                    onClick={completeSession}
                    className="bg-zinc-700 hover:bg-zinc-600 text-sm px-4 py-2 rounded"
                  >
                    Complete
                  </button>
                )}
              </div>

              {/* Add Spender Label */}
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Add Spender Label</label>
                <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-2">
                  <input
                    placeholder="0x... address"
                    value={labelAddr}
                    onChange={(e) => setLabelAddr(e.target.value)}
                    className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-xs font-mono"
                  />
                  <input
                    placeholder="Label"
                    value={labelText}
                    onChange={(e) => setLabelText(e.target.value)}
                    className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-xs"
                  />
                  <select
                    value={labelCat}
                    onChange={(e) => setLabelCat(e.target.value)}
                    className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-xs"
                  >
                    <option value="dex">DEX</option>
                    <option value="bridge">Bridge</option>
                    <option value="lending">Lending</option>
                    <option value="nft">NFT</option>
                    <option value="token">Token</option>
                    <option value="other">Other</option>
                  </select>
                  <button
                    onClick={addLabel}
                    className="bg-blue-600 hover:bg-blue-700 text-xs px-3 py-1.5 rounded"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>

            {/* Risk Summary */}
            <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-5">
              <h2 className="text-sm font-semibold text-zinc-400 mb-3">Risk Summary</h2>
              <RiskPanel
                assessment={calculateRisk(
                  transactions.map((t) => {
                    const decoded = t.decodedJson ? JSON.parse(t.decodedJson) : null;
                    return {
                      method: decoded?.method || "unknown",
                      isUnlimitedApproval: decoded?.isUnlimited || false,
                      spenderKnown: !!decoded?.spenderLabel,
                      timestamp: new Date(t.minedAt || Date.now()).getTime(),
                    };
                  })
                )}
              />
            </div>
          </div>
        )}

        {/* Events Tab */}
        {activeTab === "events" && (
          <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-5">
            <h2 className="text-sm font-semibold text-zinc-400 mb-3">
              Timeline ({events.length} events)
            </h2>
            <Timeline
              events={events.map((e) => ({
                id: e.id,
                ts: e.ts,
                kind: e.kind,
                step: e.step,
                payload: e.payloadJson ? JSON.parse(e.payloadJson) : undefined,
                decoded: e.decodedJson ? JSON.parse(e.decodedJson) : undefined,
              }))}
            />
          </div>
        )}

        {/* Transactions Tab */}
        {activeTab === "transactions" && (
          <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-5">
            <h2 className="text-sm font-semibold text-zinc-400 mb-3">
              Transactions ({transactions.length})
            </h2>
            {transactions.length === 0 ? (
              <p className="text-zinc-500 text-sm">No transactions recorded yet.</p>
            ) : (
              <TransactionView transactions={transactions} />
            )}
          </div>
        )}

        {/* Security Tab */}
        {activeTab === "security" && (
          <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-5">
            <h2 className="text-sm font-semibold text-zinc-400 mb-3">
              Security Blocked Attempts ({securityEvents.length})
            </h2>
            {securityEvents.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-3xl mb-2">🛡️</div>
                <p className="text-zinc-500 text-sm">No blocked attempts. All clear.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {securityEvents.map((e) => {
                  const payload = e.payloadJson ? JSON.parse(e.payloadJson) : {};
                  return (
                    <div
                      key={e.id}
                      className="bg-red-500/5 border border-red-500/20 rounded-lg p-3"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-red-400 text-xs font-semibold">
                          SECURITY_BLOCKED
                        </span>
                        <span className="text-zinc-500 text-xs">
                          {new Date(e.ts).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm text-zinc-300 mb-1">
                        Attempted method:{" "}
                        <code className="text-red-300 bg-red-500/10 px-1 rounded">
                          {payload.method || "unknown"}
                        </code>
                      </p>
                      {payload.reason && (
                        <p className="text-xs text-zinc-500">{payload.reason}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Replay Tab */}
        {activeTab === "replay" && (
          <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-5">
            <h2 className="text-sm font-semibold text-zinc-400 mb-3">Timeline Replay</h2>
            <ReplayControls
              events={events.map((e) => ({
                id: e.id,
                ts: e.ts,
                kind: e.kind,
                step: e.step,
                payload: e.payloadJson ? JSON.parse(e.payloadJson) : undefined,
                decoded: e.decodedJson ? JSON.parse(e.decodedJson) : undefined,
              }))}
              onSeek={(_eventId, _index) => {}}
            />
          </div>
        )}

        {/* Export Tab */}
        {activeTab === "export" && (
          <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-5">
            <h2 className="text-sm font-semibold text-zinc-400 mb-3">Export Report</h2>
            <div className="space-y-4">
              <div className="flex gap-3">
                <button
                  onClick={exportReport}
                  disabled={exporting}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-sm px-6 py-2 rounded"
                >
                  {exporting ? "Generating..." : "Generate Report"}
                </button>
                <button
                  onClick={downloadReport}
                  className="bg-zinc-700 hover:bg-zinc-600 text-sm px-6 py-2 rounded"
                >
                  Download JSON
                </button>
              </div>

              {exportResult && (
                <div className="bg-zinc-800 rounded-lg p-4">
                  <p className="text-xs text-zinc-500 mb-1">Report Integrity Hash (keccak256)</p>
                  <p className="font-mono text-sm text-emerald-400 break-all">
                    {exportResult.hash}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
