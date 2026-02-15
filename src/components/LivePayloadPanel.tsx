"use client";

import { useState } from "react";
import JsonViewer from "./JsonViewer";
import { METHOD_EXPLANATIONS } from "@/lib/walletconnect";

export interface PayloadEntry {
  id: string;
  timestamp: string;
  method: string;
  params: unknown;
  response?: unknown;
  classification: "SAFE_READONLY" | "SAFE_OFFCHAIN_SIGNATURE" | "BLOCKED";
}

interface LivePayloadPanelProps {
  entries: PayloadEntry[];
}

const BADGE_STYLES: Record<string, string> = {
  SAFE_READONLY: "badge-safe",
  SAFE_OFFCHAIN_SIGNATURE: "badge-info",
  BLOCKED: "badge-blocked",
};

const BADGE_LABELS: Record<string, string> = {
  SAFE_READONLY: "SAFE · READ-ONLY",
  SAFE_OFFCHAIN_SIGNATURE: "SAFE · OFF-CHAIN SIGNATURE",
  BLOCKED: "BLOCKED",
};

// Static redacted examples of dangerous payloads
const REDACTED_EXAMPLES = [
  {
    method: "eth_sendTransaction",
    description: "Sends a real on-chain transaction — can transfer ETH, call approve(), or interact with any contract",
    redactedPayload: `{
  "method": "eth_sendTransaction",
  "params": [{
    "from": "0x████████████████████████████████████████",
    "to": "0x████████████████████████████████████████",
    "data": "0x095ea7b3██████████████████████████████████████████████████████████████",
    "value": "0x0",
    "gas": "0x████"
  }]
}`,
  },
  {
    method: "eth_signTypedData_v4 (Permit)",
    description: "Signs an EIP-2612 Permit — grants token spending rights off-chain, redeemable by anyone with the signature",
    redactedPayload: `{
  "method": "eth_signTypedData_v4",
  "params": ["0x████...████", {
    "types": {
      "Permit": [
        {"name": "owner",    "type": "address"},
        {"name": "spender",  "type": "address"},
        {"name": "value",    "type": "uint256"},
        {"name": "nonce",    "type": "uint256"},
        {"name": "deadline", "type": "uint256"}
      ]
    },
    "message": {
      "owner":    "████...████",
      "spender":  "████...████",
      "value":    "████████████████",
      "nonce":    "██",
      "deadline": "████████████"
    }
  }]
}`,
  },
];

export default function LivePayloadPanel({ entries }: LivePayloadPanelProps) {
  const [showDangerous, setShowDangerous] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-semibold text-base">Live Payload Inspector</h3>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 live-dot" />
          <span className="text-xs text-slate-400 font-mono">{entries.length} requests</span>
        </div>
      </div>

      {/* Active entries */}
      <div className="space-y-3">
        {entries.length === 0 && (
          <div className="text-center py-8 text-slate-500 text-sm">
            No WalletConnect requests yet. Click "Next" to begin.
          </div>
        )}

        {entries.map((entry) => {
          const explanation = METHOD_EXPLANATIONS[entry.method];
          const isExpanded = expandedId === entry.id;

          return (
            <div key={entry.id} className="card-glow p-4 animate-slide-up">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <code className="text-sm font-mono text-emerald-400 font-semibold">{entry.method}</code>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold ${BADGE_STYLES[entry.classification]}`}>
                    {BADGE_LABELS[entry.classification]}
                  </span>
                </div>
                <span className="text-[10px] text-slate-500 font-mono whitespace-nowrap">
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </span>
              </div>

              {explanation && (
                <p className="text-xs text-slate-400 mb-2 leading-relaxed">{explanation.description}</p>
              )}

              <div className="flex items-center gap-3 text-[10px] text-slate-500 font-mono mb-2">
                <span>Changes blockchain: <span className={explanation?.changesBlockchain ? "text-red-400" : "text-emerald-400"}>{explanation?.changesBlockchain ? "YES ⚠" : "NO ✓"}</span></span>
                <span>ID: {entry.id.slice(0, 8)}</span>
              </div>

              <button
                onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                className="text-xs text-slate-500 hover:text-emerald-400 font-mono transition-colors"
              >
                {isExpanded ? "▾ Hide Raw" : "▸ Show Raw JSON"}
              </button>

              {isExpanded && (
                <div className="mt-2 space-y-2">
                  <JsonViewer data={entry.params} label="Request Params" maxHeight="150px" />
                  {entry.response !== undefined && (
                    <JsonViewer data={entry.response} label="Response" maxHeight="150px" />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Compare to dangerous section */}
      <div className="mt-6 border-t border-slate-800 pt-4">
        <button
          onClick={() => setShowDangerous(!showDangerous)}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-yellow-400 transition-colors"
        >
          <span className={`transition-transform ${showDangerous ? "rotate-90" : ""}`}>▸</span>
          Compare to Dangerous Methods (Redacted Examples)
        </button>

        {showDangerous && (
          <div className="mt-3 space-y-4">
            <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/30">
              <p className="text-xs text-red-400 font-semibold mb-1">⚠ BLOCKED DEMONSTRATION – CANNOT BE SENT BY THIS APP</p>
              <p className="text-xs text-slate-400">
                The following are redacted payload shapes showing what dangerous WC requests look like.
                All operational data has been replaced with placeholder characters (████).
                These payloads are non-functional and cannot be used.
              </p>
            </div>

            {REDACTED_EXAMPLES.map((ex, i) => (
              <div key={i} className="card-glow p-4 border-red-900/20">
                <div className="flex items-center gap-2 mb-2">
                  <code className="text-sm font-mono text-red-400">{ex.method}</code>
                  <span className="badge-blocked text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold">
                    BLOCKED
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-2">{ex.description}</p>
                <pre className="json-viewer text-red-300/60 text-[11px]" style={{ maxHeight: "200px" }}>
                  {ex.redactedPayload}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
