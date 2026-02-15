"use client";

import { useState, useCallback } from "react";
import { checkAllowlist } from "@/lib/walletconnect";
import type { PayloadEntry } from "./LivePayloadPanel";

interface WalletConnectManagerProps {
  sessionId: string;
  sessionSlug: string;
  onPayloadEntry: (entry: PayloadEntry) => void;
  onConnected: (address: string, chainId: number) => void;
  onDisconnected: () => void;
}

export default function WalletConnectManager({
  sessionId,
  sessionSlug,
  onPayloadEntry,
  onConnected,
  onDisconnected,
}: WalletConnectManagerProps) {
  const [status, setStatus] = useState<"disconnected" | "connecting" | "connected">("disconnected");
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [siweStatus, setSiweStatus] = useState<"none" | "pending" | "verified">("none");
  const [attestationStatus, setAttestationStatus] = useState<"none" | "pending" | "verified">("none");
  const [error, setError] = useState<string | null>(null);

  const logEvent = useCallback(async (kind: string, payload?: unknown) => {
    try {
      await fetch(`/api/sessions/${sessionId}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, payloadJson: payload }),
      });
    } catch {
      // Non-critical
    }
  }, [sessionId]);

  const addPayload = useCallback((method: string, params: unknown, response?: unknown) => {
    const result = checkAllowlist(method);
    const entry: PayloadEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      method,
      params,
      response,
      classification: result.allowed ? result.classification : "BLOCKED",
    };
    onPayloadEntry(entry);
    return entry;
  }, [onPayloadEntry]);

  const handleConnect = useCallback(async () => {
    setStatus("connecting");
    setError(null);

    try {
      // Dynamic import to avoid SSR
      const { SignClient } = await import("@walletconnect/sign-client");

      const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
      if (!projectId) {
        throw new Error("WalletConnect Project ID not configured");
      }

      const client = await SignClient.init({
        projectId,
        metadata: {
          name: "SAFECRYPTOProof Education",
          description: "Blockchain education monitoring platform – read-only",
          url: process.env.NEXT_PUBLIC_APP_BASE_URL || "http://localhost:3000",
          icons: [],
        },
      });

      // Create session
      const { uri, approval } = await client.connect({
        requiredNamespaces: {
          eip155: {
            methods: ["personal_sign", "eth_signTypedData_v4"],
            chains: ["eip155:1"],
            events: ["chainChanged", "accountsChanged"],
          },
        },
      });

      if (uri) {
        // Open WalletConnect modal via deep link
        window.open(`https://walletconnect.com/wc?uri=${encodeURIComponent(uri)}`, "_blank");
      }

      const session = await approval();
      const accounts = session.namespaces.eip155?.accounts || [];
      const addr = accounts[0]?.split(":")[2] || null;

      if (!addr) throw new Error("No account returned");

      setAddress(addr);
      setStatus("connected");
      await logEvent("WC_CONNECTED", { address: addr });

      // ── eth_chainId ──
      const chainResult = await client.request({
        topic: session.topic,
        chainId: "eip155:1",
        request: { method: "eth_chainId", params: [] },
      });
      const cId = parseInt(chainResult as string, 16) || 1;
      setChainId(cId);
      addPayload("eth_chainId", [], chainResult);
      await logEvent("CHAIN_ID_FETCHED", { chainId: cId });

      // ── eth_accounts ──
      const accountsResult = await client.request({
        topic: session.topic,
        chainId: "eip155:1",
        request: { method: "eth_accounts", params: [] },
      });
      addPayload("eth_accounts", [], accountsResult);
      await logEvent("ACCOUNTS_FETCHED", { accounts: accountsResult });

      onConnected(addr, cId);

      // Store client reference for SIWE/attestation
      (window as unknown as Record<string, unknown>).__wcClient = client;
      (window as unknown as Record<string, unknown>).__wcTopic = session.topic;

    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed");
      setStatus("disconnected");
    }
  }, [logEvent, addPayload, onConnected]);

  const handleSIWE = useCallback(async () => {
    if (!address) return;
    setSiweStatus("pending");

    try {
      // Get nonce from server
      const nonceRes = await fetch("/api/siwe/nonce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, address, chainId }),
      });
      const { message } = await nonceRes.json();

      const client = (window as unknown as Record<string, unknown>).__wcClient as any;
      const topic = (window as unknown as Record<string, unknown>).__wcTopic as string;

      if (!client || !topic) throw new Error("WalletConnect session lost");

      // Check allowlist
      const allowed = checkAllowlist("personal_sign");
      if (!allowed.allowed) throw new Error("personal_sign blocked");

      // Request signature
      const signature = await client.request({
        topic,
        chainId: "eip155:1",
        request: {
          method: "personal_sign",
          params: [message, address],
        },
      });

      addPayload("personal_sign", { message: message.slice(0, 200) + "...", address }, { signature: (signature as string).slice(0, 20) + "..." });

      // Verify on server
      const verifyRes = await fetch("/api/siwe/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, message, signature, address }),
      });
      const verifyData = await verifyRes.json();

      if (verifyData.verified) {
        setSiweStatus("verified");
      } else {
        throw new Error(verifyData.error || "SIWE verification failed");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "SIWE failed");
      setSiweStatus("none");
    }
  }, [address, sessionId, chainId, addPayload]);

  const handleAttestation = useCallback(async () => {
    if (!address) return;
    setAttestationStatus("pending");

    try {
      // Generate attestation from server
      const genRes = await fetch("/api/attestation/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, walletAddress: address, chainId }),
      });
      const { typedData } = await genRes.json();

      const client = (window as unknown as Record<string, unknown>).__wcClient as any;
      const topic = (window as unknown as Record<string, unknown>).__wcTopic as string;

      if (!client || !topic) throw new Error("WalletConnect session lost");

      const allowed = checkAllowlist("eth_signTypedData_v4");
      if (!allowed.allowed) throw new Error("eth_signTypedData_v4 blocked");

      const signature = await client.request({
        topic,
        chainId: "eip155:1",
        request: {
          method: "eth_signTypedData_v4",
          params: [address, JSON.stringify(typedData)],
        },
      });

      addPayload("eth_signTypedData_v4", typedData, { signature: (signature as string).slice(0, 20) + "..." });

      // Verify on server
      const verifyRes = await fetch("/api/attestation/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, walletAddress: address, typedData, signature }),
      });
      const verifyData = await verifyRes.json();

      if (verifyData.verified) {
        setAttestationStatus("verified");
      } else {
        throw new Error(verifyData.error || "Attestation verification failed");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Attestation failed");
      setAttestationStatus("none");
    }
  }, [address, sessionId, chainId, addPayload]);

  const handleDisconnect = useCallback(async () => {
    try {
      const client = (window as unknown as Record<string, unknown>).__wcClient as any;
      const topic = (window as unknown as Record<string, unknown>).__wcTopic as string;
      if (client && topic) {
        await client.disconnect({ topic, reason: { code: 6000, message: "User disconnected" } });
      }
    } catch { /* ignore */ }
    setStatus("disconnected");
    setAddress(null);
    setChainId(null);
    setSiweStatus("none");
    setAttestationStatus("none");
    await logEvent("WC_DISCONNECTED");
    onDisconnected();
  }, [logEvent, onDisconnected]);

  return (
    <div className="space-y-4">
      {/* Status display */}
      <div className="flex items-center gap-3">
        <div className={`w-3 h-3 rounded-full ${
          status === "connected" ? "bg-emerald-400 live-dot" :
          status === "connecting" ? "bg-yellow-400 animate-pulse" :
          "bg-slate-600"
        }`} />
        <span className="text-sm font-medium">
          {status === "connected" ? "Connected" :
           status === "connecting" ? "Connecting..." :
           "Disconnected"}
        </span>
        {address && (
          <code className="text-xs font-mono text-emerald-400">
            {address.slice(0, 6)}…{address.slice(-4)}
          </code>
        )}
        {chainId && (
          <span className="badge-info text-[10px] px-2 py-0.5 rounded-full font-mono">
            Chain {chainId}
          </span>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="p-2 rounded-lg bg-red-950/20 border border-red-900/30 text-xs text-red-400">
          {error}
          <button onClick={() => setError(null)} className="ml-2 text-red-500 hover:text-red-300">✕</button>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        {status === "disconnected" && (
          <button
            onClick={handleConnect}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-semibold text-sm transition-all hover:shadow-lg hover:shadow-emerald-500/20"
          >
            Connect Wallet
          </button>
        )}

        {status === "connected" && siweStatus !== "verified" && (
          <button
            onClick={handleSIWE}
            disabled={siweStatus === "pending"}
            className="px-4 py-2 rounded-lg bg-blue-900/40 text-blue-400 border border-blue-700/40 text-xs font-mono hover:bg-blue-900/60 transition-colors disabled:opacity-50"
          >
            {siweStatus === "pending" ? "Signing..." : "Sign In (SIWE)"}
          </button>
        )}
        {siweStatus === "verified" && (
          <span className="badge-safe px-3 py-1.5 rounded-lg text-xs font-mono">✓ SIWE Verified</span>
        )}

        {status === "connected" && siweStatus === "verified" && attestationStatus !== "verified" && (
          <button
            onClick={handleAttestation}
            disabled={attestationStatus === "pending"}
            className="px-4 py-2 rounded-lg bg-purple-900/40 text-purple-400 border border-purple-700/40 text-xs font-mono hover:bg-purple-900/60 transition-colors disabled:opacity-50"
          >
            {attestationStatus === "pending" ? "Signing..." : "Sign Attestation (Optional)"}
          </button>
        )}
        {attestationStatus === "verified" && (
          <span className="badge-safe px-3 py-1.5 rounded-lg text-xs font-mono">✓ Attestation Signed</span>
        )}

        {status === "connected" && (
          <button
            onClick={handleDisconnect}
            className="px-4 py-2 rounded-lg bg-slate-800 text-slate-400 text-xs font-mono hover:text-red-400 transition-colors ml-auto"
          >
            Disconnect
          </button>
        )}
      </div>
    </div>
  );
}
