"use client";

import { useState } from "react";
import JsonViewer from "./JsonViewer";

interface TxData {
  id: string;
  txHash: string;
  status: string;
  from: string;
  to: string | null;
  value: string;
  blockNumber: number | null;
  confirmations: number;
  decodedJson: string | null;
  logEvents: Array<{
    id: string;
    address: string;
    topic0: string | null;
    decodedJson: string | null;
  }>;
}

interface TransactionViewProps {
  transactions: TxData[];
  labels?: Map<string, string>;
}

const STATUS_BADGES: Record<string, string> = {
  PENDING: "badge-warning",
  MINED: "badge-info",
  CONFIRMED: "badge-safe",
  FAILED: "badge-blocked",
};

export default function TransactionView({ transactions, labels }: TransactionViewProps) {
  const [expandedTx, setExpandedTx] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  if (transactions.length === 0) {
    return (
      <div className="text-center py-8 text-slate-500 text-sm">
        No transactions detected yet. Perform an approve/transfer externally to see it here.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-slate-400 font-mono">{transactions.length} transactions</span>
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="text-xs text-slate-500 hover:text-emerald-400 font-mono transition-colors"
        >
          {showAdvanced ? "Hide Advanced" : "Show Advanced"}
        </button>
      </div>

      {transactions.map((tx) => {
        const decoded = tx.decodedJson ? JSON.parse(tx.decodedJson) : null;
        const isExpanded = expandedTx === tx.id;

        return (
          <div key={tx.id} className="card-glow p-4 animate-slide-up">
            {/* Header */}
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 flex-wrap">
                {decoded?.method && (
                  <span className={`font-mono text-sm font-semibold ${
                    decoded.method === "approve" ? "text-orange-400" :
                    decoded.method === "transfer" ? "text-purple-400" :
                    decoded.method === "transferFrom" ? "text-red-400" :
                    "text-slate-300"
                  }`}>
                    {decoded.method}()
                  </span>
                )}
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold ${STATUS_BADGES[tx.status] || "badge-info"}`}>
                  {tx.status}
                </span>
                {tx.confirmations > 0 && (
                  <span className="text-[10px] text-slate-500 font-mono">
                    {tx.confirmations} conf
                  </span>
                )}
              </div>
              <a
                href={`https://etherscan.io/tx/${tx.txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] text-blue-400 hover:text-blue-300 font-mono shrink-0"
              >
                Etherscan ↗
              </a>
            </div>

            {/* Hash */}
            <div className="text-[11px] text-slate-500 font-mono mb-2 truncate">
              {tx.txHash}
            </div>

            {/* Decoded params */}
            {decoded?.params && (
              <div className="space-y-1 mb-2">
                {decoded.params.spender && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">Spender:</span>
                    <code className="text-orange-400 font-mono">{decoded.params.spender}</code>
                    {labels?.get(decoded.params.spender) && (
                      <span className="badge-info text-[10px] px-1.5 py-0.5 rounded font-mono">
                        {labels.get(decoded.params.spender)}
                      </span>
                    )}
                  </div>
                )}
                {decoded.params.to && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">To:</span>
                    <code className="text-purple-400 font-mono">{decoded.params.to}</code>
                    {labels?.get(decoded.params.to) && (
                      <span className="badge-info text-[10px] px-1.5 py-0.5 rounded font-mono">
                        {labels.get(decoded.params.to)}
                      </span>
                    )}
                  </div>
                )}
                {decoded.params.valueFormatted && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">Amount:</span>
                    <span className={`font-mono font-semibold ${
                      decoded.isUnlimitedApproval ? "text-red-400" : "text-emerald-400"
                    }`}>
                      {decoded.params.valueFormatted}
                    </span>
                    {decoded.isUnlimitedApproval && (
                      <span className="badge-blocked text-[10px] px-1.5 py-0.5 rounded font-mono">
                        ⚠ UNLIMITED
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Warnings */}
            {decoded?.warnings?.length > 0 && (
              <div className="space-y-1 mb-2">
                {decoded.warnings.map((w: string, i: number) => (
                  <div key={i} className="text-[11px] text-yellow-400 font-mono bg-yellow-950/20 px-2 py-1 rounded">
                    ⚠ {w}
                  </div>
                ))}
              </div>
            )}

            {/* Log events */}
            {tx.logEvents.length > 0 && (
              <div className="mt-2 space-y-1">
                <div className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">Events</div>
                {tx.logEvents.map((log) => {
                  const logDecoded = log.decodedJson ? JSON.parse(log.decodedJson) : null;
                  return (
                    <div key={log.id} className="pl-3 border-l-2 border-slate-700 text-xs">
                      <span className={`font-mono font-semibold ${
                        logDecoded?.eventName === "Approval" ? "text-orange-400" : "text-purple-400"
                      }`}>
                        {logDecoded?.eventName || "Log"}
                      </span>
                      {logDecoded?.params && (
                        <span className="text-slate-400 ml-2">
                          {logDecoded.params.owner && `owner:${logDecoded.params.owner.slice(0, 8)}…`}
                          {logDecoded.params.spender && ` spender:${logDecoded.params.spender.slice(0, 8)}…`}
                          {logDecoded.params.from && `from:${logDecoded.params.from.slice(0, 8)}…`}
                          {logDecoded.params.to && ` to:${logDecoded.params.to.slice(0, 8)}…`}
                          {logDecoded.params.valueFormatted && ` val:${logDecoded.params.valueFormatted}`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Expand / Advanced */}
            <button
              onClick={() => setExpandedTx(isExpanded ? null : tx.id)}
              className="mt-2 text-[11px] text-slate-500 hover:text-emerald-400 font-mono transition-colors"
            >
              {isExpanded ? "▾ Collapse" : "▸ Raw Data"}
            </button>

            {isExpanded && showAdvanced && (
              <div className="mt-2">
                <JsonViewer data={{ tx, decoded }} label="Full Transaction Data" />
              </div>
            )}
            {isExpanded && !showAdvanced && decoded && (
              <div className="mt-2">
                <JsonViewer data={decoded} label="Decoded Data" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
