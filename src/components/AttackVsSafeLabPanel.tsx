"use client";

import { useState } from "react";

type Section = "differences" | "damage" | "redflags" | "protocol" | "how" | "checklist" | "why";

export default function AttackVsSafeLabPanel() {
  const [activeSection, setActiveSection] = useState<Section>("differences");

  const sections: { id: Section; label: string; icon: string }[] = [
    { id: "differences", label: "Monitor vs Drainer", icon: "⚖" },
    { id: "damage", label: "Where Damage Happens", icon: "💥" },
    { id: "redflags", label: "Wallet UI Red Flags", icon: "🚩" },
    { id: "protocol", label: "Protocol Red Flags", icon: "⚠" },
    { id: "how", label: "Safe Teaching Method", icon: "🎓" },
    { id: "checklist", label: "Do/Don't Checklist", icon: "✅" },
    { id: "why", label: "Why We Can't Drain", icon: "🔒" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-7 h-7 rounded-lg bg-yellow-900/30 border border-yellow-700/30 flex items-center justify-center text-sm">
          🛡
        </div>
        <h3 className="font-display font-semibold text-base">Attack vs Safe Lab</h3>
        <span className="badge-safe text-[10px] px-2 py-0.5 rounded-full font-mono">EDUCATION ONLY</span>
      </div>

      {/* Tab navigation */}
      <div className="flex flex-wrap gap-1.5">
        {sections.map((s) => (
          <button
            key={s.id}
            onClick={() => setActiveSection(s.id)}
            className={`text-xs px-3 py-1.5 rounded-lg font-mono transition-all ${
              activeSection === s.id
                ? "bg-emerald-900/40 text-emerald-400 border border-emerald-700/40"
                : "bg-slate-800/50 text-slate-400 border border-slate-700/30 hover:border-slate-600"
            }`}
          >
            {s.icon} {s.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="card-glow p-5 min-h-[200px]">
        {activeSection === "differences" && (
          <div className="space-y-4">
            <h4 className="font-display font-semibold text-emerald-400">A) Key Functional Differences</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/30">
                <div className="text-xs font-mono text-emerald-400 font-semibold mb-2">✓ THIS APP (Monitor)</div>
                <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                  <li>• Connects wallet with read-only methods only</li>
                  <li>• Watches public blockchain data (anyone can do this)</li>
                  <li>• Decodes existing transactions after they happen</li>
                  <li>• Stores decoded data in local database for review</li>
                  <li>• Never requests transaction signing or approval</li>
                  <li>• Strict server-side method allowlist enforced</li>
                </ul>
              </div>
              <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/30">
                <div className="text-xs font-mono text-red-400 font-semibold mb-2">✗ DRAINER APP (Attacker)</div>
                <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                  <li>• Requests eth_sendTransaction for approve(MAX_UINT256)</li>
                  <li>• Requests eth_signTypedData_v4 with Permit schema</li>
                  <li>• Manipulates UI to hide true spender/amount</li>
                  <li>• Uses deceptive domain/dApp names</li>
                  <li>• Immediately drains tokens after approval</li>
                  <li>• May batch multiple drains in one session</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeSection === "damage" && (
          <div className="space-y-4">
            <h4 className="font-display font-semibold text-yellow-400">B) Where Damage Happens in Theft</h4>
            <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
              <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/30">
                <div className="font-mono text-xs text-yellow-400 mb-1">THE MOMENT OF CONSENT</div>
                <p>The theft occurs at the exact instant you click "Confirm" in your wallet on a transaction that grants spending rights to the attacker's address. This is the irreversible moment.</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/30">
                <div className="font-mono text-xs text-slate-400 mb-1">THE QR CODE IS NOT THE THEFT</div>
                <p>Scanning a QR code or connecting a wallet is safe. WalletConnect connection only shares your public address (already public on-chain). The danger is what the dApp requests <em>after</em> connection.</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/30">
                <div className="font-mono text-xs text-slate-400 mb-1">THE SIGNATURE IS THE THEFT</div>
                <p>For Permit-based attacks, the theft is the off-chain signature itself. The attacker can take that signature and submit the permit on-chain at any time, without needing your wallet again.</p>
              </div>
              <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/30">
                <div className="font-mono text-xs text-red-400 mb-1">⚠ DAMAGE SEQUENCE</div>
                <p>1. Connect → 2. Deceptive request shown → 3. User signs → 4. Attacker has approval → 5. Attacker calls transferFrom() → 6. Funds gone</p>
              </div>
            </div>
          </div>
        )}

        {activeSection === "redflags" && (
          <div className="space-y-4">
            <h4 className="font-display font-semibold text-red-400">C) Red Flags in Wallet UI</h4>
            <div className="space-y-2">
              {[
                { flag: "Approval prompt for MAX_UINT256 or 'unlimited'", severity: "critical" },
                { flag: "Spender address you don't recognize", severity: "critical" },
                { flag: "'Approve' request when you expected a 'swap' or 'mint'", severity: "high" },
                { flag: "Confusing or missing labels in wallet confirmation", severity: "high" },
                { flag: "Multiple approval requests in rapid succession", severity: "high" },
                { flag: "Token Permit signature request from unfamiliar dApp", severity: "critical" },
                { flag: "Request to sign typed data with spender/value/deadline fields", severity: "critical" },
                { flag: "dApp URL doesn't match the project it claims to be", severity: "high" },
                { flag: "Gas estimation failure or 'try anyway' prompts", severity: "medium" },
                { flag: "Pressure to act quickly ('limited time offer')", severity: "medium" },
              ].map((item, i) => (
                <div key={i} className="flex items-start gap-2 p-2 rounded bg-slate-800/30">
                  <span className={`text-xs font-mono px-1.5 py-0.5 rounded ${
                    item.severity === "critical" ? "badge-blocked" :
                    item.severity === "high" ? "badge-warning" : "badge-info"
                  }`}>
                    {item.severity.toUpperCase()}
                  </span>
                  <span className="text-xs text-slate-300">{item.flag}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeSection === "protocol" && (
          <div className="space-y-4">
            <h4 className="font-display font-semibold text-orange-400">D) Protocol-Level Red Flags</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/30">
                <div className="text-xs font-mono text-red-400 font-semibold mb-2">DANGEROUS TRANSACTION METHODS</div>
                <ul className="space-y-1 text-xs text-slate-300">
                  <li><code className="text-red-300">eth_sendTransaction</code> – sends real tx</li>
                  <li><code className="text-red-300">eth_signTransaction</code> – signs for broadcast</li>
                  <li><code className="text-red-300">wallet_sendCalls</code> – batch tx sending</li>
                </ul>
              </div>
              <div className="p-3 rounded-lg bg-yellow-950/20 border border-yellow-900/30">
                <div className="text-xs font-mono text-yellow-400 font-semibold mb-2">DANGEROUS SIGNATURE METHODS</div>
                <ul className="space-y-1 text-xs text-slate-300">
                  <li><code className="text-yellow-300">eth_signTypedData_v4</code> with Permit schema</li>
                  <li>Any EIP-712 with owner/spender/value/deadline</li>
                  <li>Seaport/Blur order signatures (NFT)</li>
                </ul>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/30">
              <div className="text-xs font-mono text-emerald-400 font-semibold mb-2">SAFE METHODS (what this app uses)</div>
              <ul className="space-y-1 text-xs text-slate-300">
                <li><code className="text-emerald-300">eth_chainId</code> – read chain ID</li>
                <li><code className="text-emerald-300">eth_accounts</code> – read addresses</li>
                <li><code className="text-emerald-300">personal_sign</code> – SIWE text signature (no on-chain effect)</li>
                <li><code className="text-emerald-300">eth_signTypedData_v4</code> – only EducationAttestation (no token fields)</li>
              </ul>
            </div>
          </div>
        )}

        {activeSection === "how" && (
          <div className="space-y-4">
            <h4 className="font-display font-semibold text-blue-400">E) How We Replicate Teaching Without Risk</h4>
            <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
              <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/30">
                <div className="font-mono text-xs text-blue-400 mb-1">1. SAFE WC CONNECT + LOGGING</div>
                <p>We connect via WalletConnect using only read-only methods. Every request and response is logged and shown to students in the Live Payload Panel.</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/30">
                <div className="font-mono text-xs text-blue-400 mb-1">2. LIVE ON-CHAIN MONITORING</div>
                <p>Real transactions performed externally (in MetaMask, etc.) are detected by our worker, decoded, and streamed to the UI in real-time. Students see exactly what approve/transfer/permit looks like.</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/30">
                <div className="font-mono text-xs text-blue-400 mb-1">3. REPLAY + DECODE</div>
                <p>After the demo, the full timeline can be replayed step by step. Every transaction is decoded showing selectors, topics, amounts, and spender labels.</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/30">
                <div className="font-mono text-xs text-blue-400 mb-1">4. FORENSIC EXPORT</div>
                <p>Generate a cryptographic proof-hash of the session report for tamper-evident record keeping.</p>
              </div>
            </div>
          </div>
        )}

        {activeSection === "checklist" && (
          <div className="space-y-4">
            <h4 className="font-display font-semibold text-emerald-400">F) Do/Don&apos;t Checklist for Students</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/30">
                <div className="text-xs font-mono text-emerald-400 font-semibold mb-3">✓ DO</div>
                <ul className="space-y-2 text-xs text-slate-300">
                  <li>✓ Always read what your wallet asks you to sign</li>
                  <li>✓ Verify the spender address on Etherscan</li>
                  <li>✓ Use limited approvals (specific amounts, not unlimited)</li>
                  <li>✓ Revoke unused approvals regularly</li>
                  <li>✓ Verify dApp URLs match official sources</li>
                  <li>✓ Use hardware wallets for significant holdings</li>
                  <li>✓ Check token Permit support before signing typed data</li>
                  <li>✓ Use tools like Revoke.cash to audit approvals</li>
                  <li>✓ Test with small amounts on testnet first</li>
                  <li>✓ Report suspicious dApps to the community</li>
                </ul>
              </div>
              <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/30">
                <div className="text-xs font-mono text-red-400 font-semibold mb-3">✗ DON&apos;T</div>
                <ul className="space-y-2 text-xs text-slate-300">
                  <li>✗ Never approve MAX_UINT256 unless you fully trust the contract</li>
                  <li>✗ Don&apos;t sign typed data with spender/value fields you don&apos;t understand</li>
                  <li>✗ Don&apos;t rush through wallet confirmations</li>
                  <li>✗ Don&apos;t connect wallet to unfamiliar sites from Discord/Twitter links</li>
                  <li>✗ Don&apos;t assume "it&apos;s just a signature" means it&apos;s safe</li>
                  <li>✗ Don&apos;t share your private key or seed phrase ever</li>
                  <li>✗ Don&apos;t ignore wallet warnings about approvals</li>
                  <li>✗ Don&apos;t leave large balances in hot wallets</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeSection === "why" && (
          <div className="space-y-4">
            <h4 className="font-display font-semibold text-emerald-400">G) Why Our App Cannot Drain Funds</h4>
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/30">
                <div className="text-xs font-mono text-emerald-400 font-semibold mb-2">1. STRICT METHOD ALLOWLIST</div>
                <p className="text-xs text-slate-300">Only 4 WalletConnect methods are permitted: eth_chainId, eth_accounts, personal_sign (SIWE only), and eth_signTypedData_v4 (EducationAttestation only). All others throw an error and are logged as SECURITY_BLOCKED.</p>
              </div>
              <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/30">
                <div className="text-xs font-mono text-emerald-400 font-semibold mb-2">2. ALL TRANSACTION METHODS BLOCKED</div>
                <p className="text-xs text-slate-300">eth_sendTransaction, eth_signTransaction, wallet_sendCalls, and all similar methods are explicitly blocked in code. The app physically cannot construct or send a transaction to the wallet.</p>
              </div>
              <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/30">
                <div className="text-xs font-mono text-emerald-400 font-semibold mb-2">3. SERVER-SIDE TYPED DATA VALIDATION</div>
                <p className="text-xs text-slate-300">eth_signTypedData_v4 is only allowed for our exact EducationAttestation schema. The server generates the payload and validates it matches exactly — no spender, value, deadline, nonces, or any token-related fields are present. Any deviation is rejected and logged.</p>
              </div>
              <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/30">
                <div className="text-xs font-mono text-emerald-400 font-semibold mb-2">4. NO CALLDATA CONSTRUCTION</div>
                <p className="text-xs text-slate-300">The app never builds approve(), transfer(), transferFrom(), or permit() calldata. It only <em>decodes</em> existing calldata from transactions that already happened on-chain.</p>
              </div>
              <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/30">
                <div className="text-xs font-mono text-emerald-400 font-semibold mb-2">5. OPEN SOURCE & AUDITABLE</div>
                <p className="text-xs text-slate-300">All code is available for review. The security guards are testable — automated tests verify that blocked methods throw errors.</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
