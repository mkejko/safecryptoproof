"use client";

interface TimelineEvent {
  id: string;
  ts: string;
  kind: string;
  step: number;
  payloadJson?: string | null;
  decodedJson?: string | null;
}

interface TimelineProps {
  events: TimelineEvent[];
  highlightId?: string | null;
}

const KIND_COLORS: Record<string, string> = {
  SESSION_CREATED: "bg-blue-400",
  NEXT_CLICKED: "bg-blue-400",
  WC_CONNECTED: "bg-emerald-400",
  WC_DISCONNECTED: "bg-slate-400",
  CHAIN_ID_FETCHED: "bg-emerald-400",
  ACCOUNTS_FETCHED: "bg-emerald-400",
  SIWE_NONCE_ISSUED: "bg-blue-400",
  SIWE_VERIFIED: "bg-emerald-400",
  TYPED_DATA_DEMO_VERIFIED: "bg-emerald-400",
  MONITORING_STARTED: "bg-cyan-400",
  MONITORING_STOPPED: "bg-slate-400",
  TX_PENDING: "bg-yellow-400",
  TX_MINED: "bg-emerald-400",
  TX_CONFIRMED: "bg-emerald-400",
  LOG_APPROVAL: "bg-orange-400",
  LOG_TRANSFER: "bg-purple-400",
  RISK_UPDATED: "bg-red-400",
  SECURITY_BLOCKED: "bg-red-500",
  WATCHED_ADDRESS_SET: "bg-cyan-400",
  REPORT_GENERATED: "bg-blue-400",
};

const KIND_LABELS: Record<string, string> = {
  SESSION_CREATED: "Session Created",
  NEXT_CLICKED: "Next Clicked",
  WC_CONNECTED: "Wallet Connected",
  WC_DISCONNECTED: "Wallet Disconnected",
  CHAIN_ID_FETCHED: "Chain ID Fetched",
  ACCOUNTS_FETCHED: "Accounts Fetched",
  SIWE_NONCE_ISSUED: "SIWE Nonce Issued",
  SIWE_VERIFIED: "SIWE Verified ✓",
  TYPED_DATA_DEMO_VERIFIED: "Attestation Signed ✓",
  MONITORING_STARTED: "Monitoring Started",
  MONITORING_STOPPED: "Monitoring Stopped",
  TX_PENDING: "Tx Pending...",
  TX_MINED: "Tx Mined ✓",
  TX_CONFIRMED: "Tx Confirmed",
  LOG_APPROVAL: "Approval Event",
  LOG_TRANSFER: "Transfer Event",
  RISK_UPDATED: "Risk Score Updated",
  SECURITY_BLOCKED: "⚠ Security Blocked",
  WATCHED_ADDRESS_SET: "Watch Address Set",
  REPORT_GENERATED: "Report Generated",
};

export default function Timeline({ events, highlightId }: TimelineProps) {
  return (
    <div className="space-y-0">
      {events.length === 0 && (
        <div className="text-center py-8 text-slate-500 text-sm">
          No events yet. Waiting for activity...
        </div>
      )}

      {events.map((event, idx) => {
        const isHighlighted = event.id === highlightId;
        const dotColor = KIND_COLORS[event.kind] || "bg-slate-400";
        const label = KIND_LABELS[event.kind] || event.kind;
        const isBlocked = event.kind === "SECURITY_BLOCKED";

        return (
          <div
            key={event.id}
            className={`relative pl-10 pb-4 ${isHighlighted ? "bg-emerald-950/10" : ""} ${
              idx === events.length - 1 ? "" : ""
            }`}
          >
            {/* Line */}
            {idx < events.length - 1 && (
              <div className="absolute left-[1.15rem] top-6 bottom-0 w-px bg-slate-800" />
            )}

            {/* Dot */}
            <div className={`absolute left-3 top-1.5 w-2.5 h-2.5 rounded-full ${dotColor} ${
              idx === events.length - 1 ? "live-dot" : ""
            }`} />

            {/* Content */}
            <div className="flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-sm font-medium ${isBlocked ? "text-red-400" : "text-slate-200"}`}>
                    {label}
                  </span>
                  <span className="text-[10px] text-slate-600 font-mono">
                    #{event.step}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                  {new Date(event.ts).toLocaleTimeString()} · {new Date(event.ts).toLocaleDateString()}
                </div>
                {event.payloadJson && (
                  <div className="mt-1 text-[11px] text-slate-500 font-mono truncate max-w-md">
                    {event.payloadJson.slice(0, 100)}{event.payloadJson.length > 100 ? "..." : ""}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
