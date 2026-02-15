import { randomBytes } from "crypto";

// In-memory nonce store (use Redis in production)
const nonceStore = new Map<string, { nonce: string; expiresAt: number }>();

/**
 * Generate and store a SIWE nonce for a session.
 */
export function generateNonce(sessionId: string): string {
  const nonce = randomBytes(16).toString("hex");
  nonceStore.set(sessionId, {
    nonce,
    expiresAt: Date.now() + 5 * 60 * 1000, // 5 min expiry
  });
  return nonce;
}

/**
 * Validate a nonce was issued for this session.
 */
export function validateNonce(sessionId: string, nonce: string): boolean {
  const entry = nonceStore.get(sessionId);
  if (!entry) return false;
  if (Date.now() > entry.expiresAt) {
    nonceStore.delete(sessionId);
    return false;
  }
  if (entry.nonce !== nonce) return false;
  nonceStore.delete(sessionId); // consume nonce
  return true;
}

/**
 * Build a SIWE message string.
 */
export function buildSiweMessage(params: {
  domain: string;
  address: string;
  uri: string;
  nonce: string;
  chainId: number;
  statement?: string;
  issuedAt?: string;
}): string {
  const issuedAt = params.issuedAt || new Date().toISOString();
  return [
    `${params.domain} wants you to sign in with your Ethereum account:`,
    params.address,
    "",
    params.statement || "Sign in to SAFECRYPTOProof Education Platform",
    "",
    `URI: ${params.uri}`,
    `Version: 1`,
    `Chain ID: ${params.chainId}`,
    `Nonce: ${params.nonce}`,
    `Issued At: ${issuedAt}`,
  ].join("\n");
}
