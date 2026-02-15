import Link from "next/link";

export default function LandingPage() {
  return (
    <main className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-925/80 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
              <span className="text-emerald-400 font-mono text-sm font-bold">S</span>
            </div>
            <span className="font-display font-semibold text-lg tracking-tight">
              SAFECRYPTO<span className="text-emerald-400">Proof</span>
            </span>
          </div>
          <Link
            href="/admin"
            className="text-sm text-slate-400 hover:text-emerald-400 transition-colors font-medium"
          >
            Admin →
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="flex-1 flex items-center justify-center px-6 py-20">
        <div className="max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-900/30 border border-emerald-800/40 text-emerald-400 text-xs font-mono mb-8">
            <span className="w-2 h-2 rounded-full bg-emerald-400 live-dot" />
            MONITORING-ONLY · EDUCATION EDITION
          </div>

          <h1 className="font-display text-5xl md:text-6xl font-bold tracking-tight leading-tight mb-6">
            Mainnet Forensics
            <br />
            <span className="text-emerald-400">Live Monitor</span> + Replay
          </h1>

          <p className="text-slate-400 text-lg md:text-xl leading-relaxed mb-10 max-w-2xl mx-auto">
            Watch real Ethereum transactions unfold step-by-step. Decode approvals, track transfers,
            assess risk — all without touching a single wei. Built for education and forensic analysis.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Link
              href="/admin"
              className="px-8 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-semibold text-base transition-all hover:shadow-lg hover:shadow-emerald-500/20"
            >
              Create Session (Admin)
            </Link>
            <Link
              href="/scan"
              className="px-8 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-display font-semibold text-base border border-slate-700 transition-all"
            >
              Scan Address (Read-only)
            </Link>
          </div>

          {/* Safety badges */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
            <div className="card-glow p-4 text-left">
              <div className="text-emerald-400 font-mono text-xs font-semibold mb-2">✓ NO TRANSACTIONS</div>
              <p className="text-slate-400 text-sm">Cannot send, sign, or approve any on-chain transaction via this app</p>
            </div>
            <div className="card-glow p-4 text-left">
              <div className="text-emerald-400 font-mono text-xs font-semibold mb-2">✓ STRICT ALLOWLIST</div>
              <p className="text-slate-400 text-sm">WalletConnect limited to connect, accounts, SIWE sign-in only</p>
            </div>
            <div className="card-glow p-4 text-left">
              <div className="text-emerald-400 font-mono text-xs font-semibold mb-2">✓ MONITOR ONLY</div>
              <p className="text-slate-400 text-sm">All blockchain data is read from public chain — never written to it</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-slate-800 bg-slate-925/50 px-6 py-16">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-display text-2xl font-semibold text-center mb-10">How It Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              { step: "01", title: "Create Session", desc: "Admin creates a demo session and shares a QR code with students" },
              { step: "02", title: "Connect Wallet", desc: "Students scan QR, connect wallet safely via WalletConnect (read-only methods)" },
              { step: "03", title: "Monitor Live", desc: "Real transactions performed externally are monitored, decoded, and scored in real-time" },
              { step: "04", title: "Replay & Learn", desc: "Review the full timeline, replay events, export forensic reports with proof hashes" },
            ].map((item) => (
              <div key={item.step} className="card-glow p-5">
                <div className="text-emerald-400 font-mono text-2xl font-bold mb-3">{item.step}</div>
                <div className="font-display font-semibold mb-2">{item.title}</div>
                <p className="text-slate-400 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 px-6 py-6">
        <div className="max-w-6xl mx-auto text-center text-slate-500 text-sm">
          SAFECRYPTOProof · Education Edition · Monitoring-Only · No on-chain transactions
        </div>
      </footer>
    </main>
  );
}
