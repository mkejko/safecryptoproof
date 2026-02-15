"use client";

import { useState } from "react";
import Link from "next/link";
import JsonViewer from "@/components/JsonViewer";

interface ScanResult {
  address: string;
  ethBalance: string;
  recentApprovals: Array<{
    tokenContract: string;
    spender: string;
    spenderLabel: string | null;
    spenderCategory: string | null;
    blockNumber: number;
    transactionHash: string;
  }>;
  totalApprovalLogs: number;
  explorerUrl: string;
  proofHash: string;
  snapshotTimestamp: string;
}

export default function ScanPage() {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleScan = async () => {
    if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
      setError("Please enter a valid Ethereum address (0x...)");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Scan failed");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen">
      <header className="border-b border-slate-800 bg-slate-925/80 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
              <span className="text-emerald-400 font-mono text-[10px] font-bold">S</span>
            </div>
            <span className="font-display font-semibold text-sm">SAFECRYPTO<span className="text-emerald-400">Proof</span></span>
          </Link>
          <span className="text-xs text-slate-500 font-mono">READ-ONLY SCAN</span>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl font-bold mb-2">Address Scanner</h1>
        <p className="text-slate-400 text-sm mb-8">Read-only scan of balances, approvals, and known spender labels. No wallet connection required.</p>

        {/* Input */}
        <div className="flex gap-3 mb-8">
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="0x... Ethereum address"
            className="flex-1 px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-mono text-sm placeholder-slate-600 focus:outline-none focus:border-emerald-700 transition-colors"
          />
          <button
            onClick={handleScan}
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-semibold text-sm transition-all disabled:opacity-50"
          >
            {loading ? "Scanning..." : "Scan"}
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/30 text-sm text-red-400 mb-6">
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-6 animate-fade-in">
            {/* Balance */}
            <div className="card-glow p-5">
              <div className="text-xs font-mono text-slate-500 uppercase tracking-wider mb-2">ETH Balance</div>
              <div className="text-3xl font-display font-bold text-emerald-400">{result.ethBalance} ETH</div>
              <a
                href={result.explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-400 hover:text-blue-300 font-mono mt-1 inline-block"
              >
                View on Etherscan ↗
              </a>
            </div>

            {/* Approvals */}
            <div className="card-glow p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs font-mono text-slate-500 uppercase tracking-wider">Recent Approvals</div>
                <span className="text-xs text-slate-500 font-mono">{result.totalApprovalLogs} total</span>
              </div>

              {result.recentApprovals.length === 0 ? (
                <div className="text-sm text-slate-500">No recent approval events found in last ~10K blocks</div>
              ) : (
                <div className="space-y-2">
                  {result.recentApprovals.map((a, i) => (
                    <div key={i} className="flex items-center gap-3 p-2 rounded bg-slate-800/50 text-xs">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-orange-400 font-mono font-semibold">Approval</span>
                          {a.spenderLabel && (
                            <span className="badge-info px-1.5 py-0.5 rounded text-[10px] font-mono">
                              {a.spenderLabel}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500 font-mono truncate mt-0.5">
                          Spender: {a.spender}
                        </div>
                        <div className="text-slate-600 font-mono truncate">
                          Token: {a.tokenContract}
                        </div>
                      </div>
                      <a
                        href={`https://etherscan.io/tx/${a.transactionHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:text-blue-300 text-[10px] font-mono shrink-0"
                      >
                        Tx ↗
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Proof Hash */}
            <div className="card-glow p-5">
              <div className="text-xs font-mono text-slate-500 uppercase tracking-wider mb-2">Proof Snapshot Hash</div>
              <code className="text-sm text-emerald-400 font-mono break-all">{result.proofHash}</code>
              <div className="text-[10px] text-slate-600 font-mono mt-1">Generated at: {result.snapshotTimestamp}</div>
            </div>

            <JsonViewer data={result} label="Full Scan Result" collapsed />
          </div>
        )}
      </div>
    </main>
  );
}
