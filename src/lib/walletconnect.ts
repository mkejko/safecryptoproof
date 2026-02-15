import { WC_ALLOWED_METHODS, WC_BLOCKED_METHODS } from "./constants";

export type AllowlistResult =
  | { allowed: true; method: string; classification: "SAFE_READONLY" | "SAFE_OFFCHAIN_SIGNATURE" }
  | { allowed: false; method: string; reason: string };

/**
 * Check if a WalletConnect JSON-RPC method is allowed.
 * Returns classification for allowed methods, or rejection reason.
 */
export function checkAllowlist(method: string): AllowlistResult {
  if (!WC_ALLOWED_METHODS.has(method)) {
    const isKnownDangerous = WC_BLOCKED_METHODS.has(method);
    return {
      allowed: false,
      method,
      reason: isKnownDangerous
        ? `BLOCKED: "${method}" can initiate on-chain state changes – forbidden by security policy`
        : `BLOCKED: "${method}" is not in the allowlist of safe methods`,
    };
  }

  const readOnly = method === "eth_chainId" || method === "eth_accounts";
  return {
    allowed: true,
    method,
    classification: readOnly ? "SAFE_READONLY" : "SAFE_OFFCHAIN_SIGNATURE",
  };
}

/**
 * Validate that typed data matches the strict EducationAttestation schema.
 * Returns true only if the payload is exactly our expected format.
 */
export function validateAttestationPayload(
  typedData: Record<string, unknown>,
  expectedSessionId: string,
  expectedWallet: string
): { valid: boolean; reason?: string } {
  try {
    const domain = typedData.domain as Record<string, unknown>;
    if (!domain) return { valid: false, reason: "Missing domain" };
    if (domain.name !== "Safecryptoproof Education") return { valid: false, reason: "Invalid domain name" };
    if (domain.version !== "1") return { valid: false, reason: "Invalid domain version" };
    if (domain.verifyingContract !== "0x0000000000000000000000000000000000000000")
      return { valid: false, reason: "Invalid verifyingContract" };

    const types = typedData.types as Record<string, unknown[]>;
    if (!types?.EducationAttestation) return { valid: false, reason: "Missing EducationAttestation type" };

    const fields = types.EducationAttestation as Array<{ name: string; type: string }>;
    const expectedFields = ["sessionId", "wallet", "timestamp", "statement"];
    const fieldNames = fields.map((f) => f.name);
    if (JSON.stringify(fieldNames) !== JSON.stringify(expectedFields))
      return { valid: false, reason: "Type fields don't match expected schema" };

    const message = typedData.message as Record<string, unknown>;
    if (!message) return { valid: false, reason: "Missing message" };
    if (message.sessionId !== expectedSessionId) return { valid: false, reason: "Session ID mismatch" };
    if ((message.wallet as string)?.toLowerCase() !== expectedWallet.toLowerCase())
      return { valid: false, reason: "Wallet address mismatch" };

    // Ensure no dangerous fields exist (spender, value, deadline, nonces, etc.)
    const dangerousFields = ["spender", "value", "deadline", "nonces", "nonce", "owner", "amount"];
    for (const field of dangerousFields) {
      if (field in message) return { valid: false, reason: `Dangerous field "${field}" found in message` };
    }

    return { valid: true };
  } catch {
    return { valid: false, reason: "Failed to parse typed data" };
  }
}

/**
 * Method explanations for the Live Payload Panel.
 */
export const METHOD_EXPLANATIONS: Record<string, {
  description: string;
  changesBlockchain: boolean;
  safetyBadge: "SAFE_READONLY" | "SAFE_OFFCHAIN_SIGNATURE" | "BLOCKED";
}> = {
  eth_chainId: {
    description: "Queries which blockchain network the wallet is connected to. Returns a chain ID number (1 = Ethereum mainnet). No data leaves the wallet.",
    changesBlockchain: false,
    safetyBadge: "SAFE_READONLY",
  },
  eth_accounts: {
    description: "Retrieves the list of wallet addresses the user has connected. Read-only – reveals public address only.",
    changesBlockchain: false,
    safetyBadge: "SAFE_READONLY",
  },
  personal_sign: {
    description: "Requests an off-chain signature of a text message. Used here for SIWE (Sign-In With Ethereum) authentication. Does NOT create any blockchain transaction.",
    changesBlockchain: false,
    safetyBadge: "SAFE_OFFCHAIN_SIGNATURE",
  },
  eth_signTypedData_v4: {
    description: "Requests an off-chain signature of structured data (EIP-712). Used here ONLY for our EducationAttestation schema with no token/spender/value fields. Server validates exact schema match.",
    changesBlockchain: false,
    safetyBadge: "SAFE_OFFCHAIN_SIGNATURE",
  },
  eth_sendTransaction: {
    description: "DANGEROUS: Sends a real on-chain transaction that can move funds, approve spending, or interact with contracts. BLOCKED by this application.",
    changesBlockchain: true,
    safetyBadge: "BLOCKED",
  },
  eth_signTransaction: {
    description: "DANGEROUS: Signs a transaction for later broadcast. Can authorize fund transfers. BLOCKED by this application.",
    changesBlockchain: true,
    safetyBadge: "BLOCKED",
  },
  wallet_sendCalls: {
    description: "DANGEROUS: Sends batch of calls/transactions. Can execute multiple state-changing operations. BLOCKED by this application.",
    changesBlockchain: true,
    safetyBadge: "BLOCKED",
  },
};
