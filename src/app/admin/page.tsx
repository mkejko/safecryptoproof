"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import QRCodeDisplay from "@/components/QRCode";

interface SessionSummary {
  id: string;
  publicSlug: string;
  title: string;
  status: string;
  watchedAddress: string | null;
  createdAt: string;
  _count: { events: number; transactions: number };
}

export default function AdminPage() {
  const [isAuthed, setIsAuthed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [creating, setCreating] = useState(false);
  const [showQR, setShowQR] = useState<string | null>(null);

  // Check auth status
  useEffect(() => {
    fetch("/api/auth/login")
      .then((r) => r.json())
      .then((d) => {
        setIsAuthed(d.isAdmin);
        if (d.isAdmin) loadSessions();
      })
      .finally(() => setLoading(false));
  }, []);

  const loadSessions = async () => {
    try {
      const res = await fetch("/api/sessions");
      if (res.ok) setSessions(await res.json());
    } catch { /* ignore */ }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (data.success) {
        setIsAuthed(true);
        loadSessions();
      } else {
        setAuthError(data.error || "Login failed");
      }
    } catch {
      setAuthError("Connection error");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/login", { method: "DELETE" });
    setIsAuthed(false);
    setSessions([]);
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          notes: newNotes || undefined,
          watchedAddress: newAddress || undefined,
        }),
      });
      if (res.ok) {
        setNewTitle("");
        setNewNotes("");
        setNewAddress("");
        loadSessions();
      }
    } catch { /* ignore */ }
    setCreating(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-slate-500 text-sm font-mono animate-pulse">Loading...</div>
      </div>
    );
  }

  // Login form
  if (!isAuthed) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4">
              <span className="text-emerald-400 font-mono text-lg font-bold">S</span>
            </div>
            <h1 className="font-display text-xl font-bold">Admin Login</h1>
            <p className="text-slate-500 text-sm mt-1">SAFECRYPTOProof</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-emerald-700"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-emerald-700"
            />
            {authError && (
              <div className="text-sm text-red-400 text-center">{authError}</div>
            )}
            <button
              type="submit"
              className="w-full px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-semibold text-sm transition-all"
            >
              Sign In
            </button>
          </form>

          <div className="text-center mt-4">
            <Link href="/" className="text-xs text-slate-500 hover:text-emerald-400">← Back to home</Link>
          </div>
        </div>
      </main>
    );
  }

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <main className="min-h-screen">
      <header className="border-b border-slate-800 bg-slate-925/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
              <span className="text-emerald-400 font-mono text-[10px] font-bold">S</span>
            </div>
            <span className="font-display font-semibold text-sm">Admin Panel</span>
          </Link>
          <button onClick={handleLogout} className="text-xs text-slate-500 hover:text-red-400 font-mono transition-colors">
            Logout
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Create Session */}
        <div className="card-glow p-5 mb-8">
          <h2 className="font-display font-semibold text-lg mb-4">Create New Session</h2>
          <form onSubmit={handleCreateSession} className="space-y-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Session title (e.g., 'DeFi Safety Workshop – March 2025')"
              className="w-full px-4 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-emerald-700"
              required
            />
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Notes (optional)"
              className="w-full px-4 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-emerald-700"
            />
            <input
              type="text"
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="Initial watched address (optional, 0x...)"
              className="w-full px-4 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-emerald-700 font-mono"
            />
            <button
              type="submit"
              disabled={creating}
              className="px-6 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-semibold text-sm transition-all disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create Session"}
            </button>
          </form>
        </div>

        {/* Sessions list */}
        <h2 className="font-display font-semibold text-lg mb-4">Sessions ({sessions.length})</h2>
        <div className="space-y-3">
          {sessions.map((s) => (
            <div key={s.id} className="card-glow p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="font-display font-semibold">{s.title}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold ${
                      s.status === "MONITORING" ? "badge-safe" :
                      s.status === "CONNECTED" ? "badge-info" :
                      "bg-slate-800 text-slate-400 border border-slate-700"
                    }`}>
                      {s.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-500 font-mono">
                    <span>Slug: {s.publicSlug}</span>
                    <span>{s._count.events} events</span>
                    <span>{s._count.transactions} txs</span>
                    <span>{new Date(s.createdAt).toLocaleDateString()}</span>
                  </div>
                  {s.watchedAddress && (
                    <code className="text-[10px] text-slate-600 font-mono mt-1 block">
                      Watching: {s.watchedAddress}
                    </code>
                  )}
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => setShowQR(showQR === s.id ? null : s.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 text-xs font-mono hover:text-emerald-400 transition-colors"
                  >
                    QR
                  </button>
                  <Link
                    href={`/s/${s.publicSlug}`}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 text-xs font-mono hover:text-emerald-400 transition-colors"
                  >
                    Public
                  </Link>
                  <Link
                    href={`/admin/sessions/${s.id}`}
                    className="px-3 py-1.5 rounded-lg bg-emerald-900/30 text-emerald-400 text-xs font-mono hover:bg-emerald-900/50 transition-colors"
                  >
                    Detail →
                  </Link>
                </div>
              </div>

              {showQR === s.id && (
                <div className="mt-4 pt-4 border-t border-slate-800 flex justify-center">
                  <QRCodeDisplay value={`${baseUrl}/s/${s.publicSlug}`} />
                </div>
              )}
            </div>
          ))}

          {sessions.length === 0 && (
            <div className="text-center py-12 text-slate-500 text-sm">
              No sessions yet. Create one above to get started.
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
