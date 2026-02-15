"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Timeline from "@/components/Timeline";
import LivePayloadPanel, { PayloadEntry } from "@/components/LivePayloadPanel";
import TransactionView from "@/components/TransactionView";
import RiskPanel from "@/components/RiskPanel";
import ReplayControls from "@/components/ReplayControls";
import WalletConnectManager from "@/components/WalletConnectManager";
import AttackVsSafeLabPanel from "@/components/AttackVsSafeLabPanel";
import { calculateRisk, RiskAssessment } from "@/lib/risk";
import { WSClient } from "@/lib/websocket-client";

type Tab = "timeline" | "wallet" | "payloads" | "transactions" | "risk" | "replay" | "lab";

interface SessionData {
  id: string;
  publicSlug: string;
  title: string;
  notes: string | null;
  status: string;
  watchedAddress: string | null;
  chainId: number;
  events: Array<{ id: string; ts: string; kind: string; step: number; payloadJson: string | null; decodedJson: string | null }>;
  transactions: Array<{
    id: string; txHash: string; status: string; from: string; to: string | null;
    value: string; blockNumber: number | null; confirmations: number;
    decodedJson: string | null; logEvents: Array<{
      id: string; address: string; topic0: string | null; decodedJson: string | null;
    }>;
  }>;
  walletConns: Array<{ walletAddress: string; chainId: number; connectedAt: string }>;
  signatures: Array<{ type: string; createdAt: string }>;
}

export default function PublicSessionPage() {
  const params = useParams();
  const slug = params.slug as string;

  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("wallet");
  const [payloads, setPayloads] = useState<PayloadEntry[]>([]);
  const [risk, setRisk] = useState<RiskAssessment | null>(null);
  const [highlightEvent, setHighlightEvent] = useState<string | null>(null);
  const [nextClicked, setNextClicked] = useState(false);

  // Load session by slug
  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/sessions/by-slug/${slug}`);
        if (res.ok) {
          const data = await res.json();
          setSession(data);
          // Calculate initial risk
          if (data.transactions.length > 0) {
            updateRisk(data.transactions);
          }
        }
      } catch { /* ignore */ }
      setLoading(false);
    }
    load();
  }, [slug]);

  // WebSocket for live updates
  useEffect(() => {
    if (!slug) return;
    const ws = new WSClient(slug);
    ws.connect();

    ws.on("message", (msg: unknown) => {
      const data = msg as { type: string; data: unknown };
      if (data.type === "event" || data.type === "transaction") {
        // Refresh session data
        fetch(`/api/sessions/by-slug/${slug}`)
          .then((r) => r.json())
          .then((d) => {
            setSession(d);
            if (d.transactions?.length > 0) updateRisk(d.transactions);
          })
          .catch(() => {});
      }
    });

    return () => ws.disconnect();
  }, [slug]);

  const updateRisk = (txs: SessionData["transactions"]) => {
    const summaries = txs.map((tx) => {
      const decoded = tx.decodedJson ? JSON.parse(tx.decodedJson) : null;
      return {
        method: decoded?.method || "unknown",
        isUnlimitedApproval: decoded?.isUnlimitedApproval || false,
        spenderKnown: false, // TODO: check labels
        timestamp: new Date(tx.id).getTime(), // approximate
      };
    });
    setRisk(calculateRisk(summaries));
  };

  const handlePayloadEntry = useCallback((entry: PayloadEntry) => {
    setPayloads((prev) => [...prev, entry]);
  }, []);

  const handleConnected = useCallback(async (address: string, chainId: number) => {
    if (!session) return;
    // Auto-set watched address
    try {
      await fetch(`/api/sessions/${session.id}/watch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ watchedAddress: address, action: "start" }),
      });
      // Refresh
      const res = await fetch(`/api/sessions/by-slug/${slug}`);
      if (res.ok) setSession(await res.json());
    } catch { /* ignore */ }
  }, [session, slug]);

  const handleNextClick = useCallback(async () => {
    setNextClicked(true);
    if (session) {
      await fetch(`/api/sessions/${session.id}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "NEXT_CLICKED" }),
      });
    }
  }, [session]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-slate-500 text-sm font-mono animate-pulse">Loading session...</div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-slate-400 text-lg mb-4">Session not found</div>
          <Link href="/" className="text-emerald-400 text-sm hover:underline">← Back to home</Link>
        </div>
      </div>
    );
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "wallet", label: "WalletConnect" },
    { id: "timeline", label: "Timeline" },
    { id: "payloads", label: "Live Payloads" },
    { id: "transactions", label: "Transactions" },
    { id: "risk", label: "Risk" },
    { id: "replay", label: "Replay" },
    { id: "lab", label: "Attack vs Safe Lab" },
  ];

  return (
    <main className="min-h-screen">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-925/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
              <span className="text-emerald-400 font-mono text-[10px] font-bold">S</span>
            </div>
            <span className="font-display font-semibold text-sm">SAFECRYPTO<span className="text-emerald-400">Proof</span></span>
          </Link>
          <div className="flex items-center gap-3">
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold ${
              session.status === "MONITORING" ? "badge-safe" :
              session.status === "CONNECTED" ? "badge-info" :
              "bg-slate-800 text-slate-400"
            }`}>
              {session.status}
            </span>
            {session.watchedAddress && (
              <code className="text-[10px] text-slate-500 font-mono hidden sm:block">
                {session.watchedAddress.slice(0, 8)}…{session.watchedAddress.slice(-4)}
              </code>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Title */}
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold mb-1">{session.title}</h1>
          {session.notes && <p className="text-slate-400 text-sm">{session.notes}</p>}
        </div>

        {/* Next button (before connection) */}
        {!nextClicked && (
          <div className="text-center py-12 mb-6">
            <button
              onClick={handleNextClick}
              className="px-10 py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xl transition-all hover:shadow-xl hover:shadow-emerald-500/20 animate-glow"
            >
              Next →
            </button>
            <p className="text-slate-500 text-sm mt-3">Click to begin WalletConnect flow</p>
          </div>
        )}

        {nextClicked && (
          <>
            {/* Tabs */}
            <div className="flex flex-wrap gap-1 mb-6 border-b border-slate-800 pb-3">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`px-4 py-2 text-sm rounded-lg font-medium transition-all ${
                    tab === t.id
                      ? "bg-emerald-900/30 text-emerald-400 border border-emerald-700/30"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                  }`}
                >
                  {t.label}
                  {t.id === "transactions" && session.transactions.length > 0 && (
                    <span className="ml-1.5 text-[10px] bg-emerald-900/40 text-emerald-400 px-1.5 py-0.5 rounded-full">
                      {session.transactions.length}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div className="min-h-[400px]">
              {tab === "wallet" && (
                <div className="space-y-6">
                  <WalletConnectManager
                    sessionId={session.id}
                    sessionSlug={slug}
                    onPayloadEntry={handlePayloadEntry}
                    onConnected={handleConnected}
                    onDisconnected={() => {}}
                  />
                  {session.walletConns.length > 0 && (
                    <div className="card-glow p-4">
                      <h4 className="text-xs font-mono text-slate-500 uppercase tracking-wider mb-2">Connection History</h4>
                      {session.walletConns.map((wc, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs py-1">
                          <code className="text-emerald-400 font-mono">{wc.walletAddress.slice(0, 10)}…</code>
                          <span className="text-slate-500">Chain {wc.chainId}</span>
                          <span className="text-slate-600">{new Date(wc.connectedAt).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === "timeline" && <Timeline events={session.events} highlightId={highlightEvent} />}
              {tab === "payloads" && <LivePayloadPanel entries={payloads} />}
              {tab === "transactions" && <TransactionView transactions={session.transactions} />}
              {tab === "risk" && <RiskPanel assessment={risk} />}
              {tab === "replay" && (
                <ReplayControls
                  events={session.events}
                  onSeek={(id) => setHighlightEvent(id)}
                />
              )}
              {tab === "lab" && <AttackVsSafeLabPanel />}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
