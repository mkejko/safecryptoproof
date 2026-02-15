import { ethers } from "ethers";

// ──── ERC-20 Selectors ────
export const SELECTORS = {
  APPROVE: "0x095ea7b3",
  TRANSFER: "0xa9059cbb",
  TRANSFER_FROM: "0x23b872dd",
  PERMIT: "0xd505accf",
} as const;

export const SELECTOR_NAMES: Record<string, string> = {
  "0x095ea7b3": "approve(address,uint256)",
  "0xa9059cbb": "transfer(address,uint256)",
  "0x23b872dd": "transferFrom(address,address,uint256)",
  "0xd505accf": "permit(address,address,uint256,uint256,uint8,bytes32,bytes32)",
};

// ──── ERC-20 Event Topics ────
export const TOPICS = {
  APPROVAL: ethers.id("Approval(address,address,uint256)"),
  TRANSFER: ethers.id("Transfer(address,address,uint256)"),
} as const;

export const TOPIC_NAMES: Record<string, string> = {
  [TOPICS.APPROVAL]: "Approval(address,address,uint256)",
  [TOPICS.TRANSFER]: "Transfer(address,address,uint256)",
};

// ──── MAX_UINT256 ────
export const MAX_UINT256 = ethers.MaxUint256;
export const MAX_UINT256_HEX = "0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff";

// ──── WalletConnect Allowlist ────
export const WC_ALLOWED_METHODS = new Set([
  "eth_chainId",
  "eth_accounts",
  "personal_sign",
  "eth_signTypedData_v4",
]);

export const WC_BLOCKED_METHODS = new Set([
  "eth_sendTransaction",
  "eth_signTransaction",
  "eth_sendRawTransaction",
  "wallet_sendCalls",
  "wallet_sendTransaction",
]);

// ──── Session Event Kinds ────
export const EVENT_KINDS = {
  SESSION_CREATED: "SESSION_CREATED",
  NEXT_CLICKED: "NEXT_CLICKED",
  WC_CONNECTED: "WC_CONNECTED",
  WC_DISCONNECTED: "WC_DISCONNECTED",
  CHAIN_ID_FETCHED: "CHAIN_ID_FETCHED",
  ACCOUNTS_FETCHED: "ACCOUNTS_FETCHED",
  SIWE_NONCE_ISSUED: "SIWE_NONCE_ISSUED",
  SIWE_VERIFIED: "SIWE_VERIFIED",
  TYPED_DATA_DEMO_VERIFIED: "TYPED_DATA_DEMO_VERIFIED",
  MONITORING_STARTED: "MONITORING_STARTED",
  MONITORING_STOPPED: "MONITORING_STOPPED",
  TX_PENDING: "TX_PENDING",
  TX_MINED: "TX_MINED",
  TX_CONFIRMED: "TX_CONFIRMED",
  LOG_APPROVAL: "LOG_APPROVAL",
  LOG_TRANSFER: "LOG_TRANSFER",
  RISK_UPDATED: "RISK_UPDATED",
  SECURITY_BLOCKED: "SECURITY_BLOCKED",
  REPORT_GENERATED: "REPORT_GENERATED",
  WATCHED_ADDRESS_SET: "WATCHED_ADDRESS_SET",
} as const;

// ──── Education Attestation EIP-712 ────
export const ATTESTATION_DOMAIN = {
  name: "Safecryptoproof Education",
  version: "1",
  verifyingContract: "0x0000000000000000000000000000000000000000",
} as const;

export const ATTESTATION_TYPES: Record<string, Array<{name: string; type: string}>> = {
  EducationAttestation: [
    { name: "sessionId", type: "string" },
    { name: "wallet", type: "address" },
    { name: "timestamp", type: "uint256" },
    { name: "statement", type: "string" },
  ],
};

// ──── Confirmation Thresholds ────
export const CONFIRMATION_THRESHOLDS = [1, 3, 6, 12] as const;
