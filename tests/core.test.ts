/**
 * SAFECRYPTOProof Test Suite
 *
 * Tests for core security and logic modules.
 * Run: npx jest tests/core.test.ts (or npx tsx --test tests/core.test.ts)
 *
 * Uses Node.js built-in test runner + assert for zero extra deps.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ethers } from "ethers";

// ──── Import modules under test ────
import { decodeTxInput, decodeLog, isMaxUint256 } from "../src/lib/decoder";
import { calculateRisk } from "../src/lib/risk";
import { checkAllowlist, validateAttestationPayload } from "../src/lib/walletconnect";
import { MAX_UINT256, TOPICS } from "../src/lib/constants";

// ──── Helper: build approve calldata ────
const erc20Iface = new ethers.Interface([
  "function approve(address spender, uint256 value)",
  "function transfer(address to, uint256 value)",
  "function transferFrom(address from, address to, uint256 value)",
]);

function encodeApprove(spender: string, value: bigint): string {
  return erc20Iface.encodeFunctionData("approve", [spender, value]);
}

function encodeTransfer(to: string, value: bigint): string {
  return erc20Iface.encodeFunctionData("transfer", [to, value]);
}

function encodeTransferFrom(from: string, to: string, value: bigint): string {
  return erc20Iface.encodeFunctionData("transferFrom", [from, to, value]);
}

// ════════════════════════════════════════
// DECODER TESTS
// ════════════════════════════════════════

describe("Decoder – decodeTxInput", () => {
  it("decodes approve with limited value", () => {
    const spender = "0x1111111111111111111111111111111111111111";
    const value = ethers.parseUnits("100", 18);
    const input = encodeApprove(spender, value);
    const result = decodeTxInput(input);

    assert.ok(result);
    assert.equal(result.selector, "0x095ea7b3");
    assert.equal(result.method, "approve");
    assert.equal(result.params.spender, spender.toLowerCase());
    assert.equal(result.params.value, value.toString());
    assert.equal(result.isUnlimitedApproval, false);
    assert.equal(result.warnings.length, 0);
  });

  it("decodes approve with MAX_UINT256 (unlimited)", () => {
    const spender = "0x2222222222222222222222222222222222222222";
    const input = encodeApprove(spender, MAX_UINT256);
    const result = decodeTxInput(input);

    assert.ok(result);
    assert.equal(result.method, "approve");
    assert.equal(result.isUnlimitedApproval, true);
    assert.ok(result.warnings.some((w) => w.includes("UNLIMITED")));
    assert.ok(result.params.valueFormatted?.includes("MAX_UINT256"));
  });

  it("decodes transfer", () => {
    const to = "0x3333333333333333333333333333333333333333";
    const value = ethers.parseUnits("50", 18);
    const input = encodeTransfer(to, value);
    const result = decodeTxInput(input);

    assert.ok(result);
    assert.equal(result.selector, "0xa9059cbb");
    assert.equal(result.method, "transfer");
    assert.equal(result.params.to, to.toLowerCase());
  });

  it("decodes transferFrom", () => {
    const from = "0x4444444444444444444444444444444444444444";
    const to = "0x5555555555555555555555555555555555555555";
    const value = ethers.parseUnits("25", 18);
    const input = encodeTransferFrom(from, to, value);
    const result = decodeTxInput(input);

    assert.ok(result);
    assert.equal(result.selector, "0x23b872dd");
    assert.equal(result.method, "transferFrom");
    assert.equal(result.params.from, from.toLowerCase());
    assert.equal(result.params.to, to.toLowerCase());
  });

  it("returns null for empty input", () => {
    assert.equal(decodeTxInput(""), null);
    assert.equal(decodeTxInput("0x"), null);
  });

  it("handles unknown selector", () => {
    const result = decodeTxInput("0xdeadbeef0000000000000000");
    assert.ok(result);
    assert.equal(result.method, "unknown");
  });
});

// ════════════════════════════════════════
// MAX_UINT256 DETECTION
// ════════════════════════════════════════

describe("isMaxUint256", () => {
  it("returns true for MAX_UINT256 bigint", () => {
    assert.ok(isMaxUint256(MAX_UINT256));
  });

  it("returns true for MAX_UINT256 string", () => {
    assert.ok(isMaxUint256(MAX_UINT256.toString()));
  });

  it("returns false for other values", () => {
    assert.equal(isMaxUint256(0n), false);
    assert.equal(isMaxUint256("1000000"), false);
    assert.equal(isMaxUint256(ethers.parseUnits("100", 18)), false);
  });

  it("returns false for invalid input", () => {
    assert.equal(isMaxUint256("not-a-number"), false);
  });
});

// ════════════════════════════════════════
// LOG DECODING
// ════════════════════════════════════════

describe("Decoder – decodeLog", () => {
  // Helper: manually encode an Approval log with indexed topics
  function encodeApprovalLog(owner: string, spender: string, value: bigint) {
    const topic0 = TOPICS.APPROVAL;
    const topic1 = ethers.zeroPadValue(owner, 32);
    const topic2 = ethers.zeroPadValue(spender, 32);
    const data = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [value]);
    return { topics: [topic0, topic1, topic2], data };
  }

  function encodeTransferLog(from: string, to: string, value: bigint) {
    const topic0 = TOPICS.TRANSFER;
    const topic1 = ethers.zeroPadValue(from, 32);
    const topic2 = ethers.zeroPadValue(to, 32);
    const data = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [value]);
    return { topics: [topic0, topic1, topic2], data };
  }

  it("decodes Approval event log", () => {
    const owner = "0x1111111111111111111111111111111111111111";
    const spender = "0x2222222222222222222222222222222222222222";
    const value = ethers.parseUnits("100", 18);

    const log = encodeApprovalLog(owner, spender, value);
    const result = decodeLog(log);
    assert.ok(result);
    assert.equal(result.eventName, "Approval");
    assert.equal(result.params.owner, owner.toLowerCase());
    assert.equal(result.params.spender, spender.toLowerCase());
  });

  it("detects unlimited Approval log", () => {
    const owner = "0x1111111111111111111111111111111111111111";
    const spender = "0x2222222222222222222222222222222222222222";

    const log = encodeApprovalLog(owner, spender, MAX_UINT256);
    const result = decodeLog(log);
    assert.ok(result);
    assert.equal(result.isUnlimitedApproval, true);
  });

  it("decodes Transfer event log", () => {
    const from = "0x3333333333333333333333333333333333333333";
    const to = "0x4444444444444444444444444444444444444444";
    const value = ethers.parseUnits("10", 18);

    const log = encodeTransferLog(from, to, value);
    const result = decodeLog(log);
    assert.ok(result);
    assert.equal(result.eventName, "Transfer");
    assert.equal(result.params.from, from.toLowerCase());
    assert.equal(result.params.to, to.toLowerCase());
  });

  it("returns null for unknown topic", () => {
    assert.equal(decodeLog({ topics: ["0xdeadbeef"], data: "0x" }), null);
  });
});

// ════════════════════════════════════════
// RISK ENGINE
// ════════════════════════════════════════

describe("Risk Engine – calculateRisk", () => {
  it("returns safe for no transactions", () => {
    const result = calculateRisk([]);
    assert.equal(result.totalScore, 0);
    assert.equal(result.level, "safe");
    assert.equal(result.factors.length, 0);
  });

  it("scores +70 for unlimited approval", () => {
    const result = calculateRisk([
      { method: "approve", isUnlimitedApproval: true, spenderKnown: true, timestamp: 1000 },
    ]);
    assert.ok(result.totalScore >= 70);
    assert.ok(result.factors.some((f) => f.reason.includes("Unlimited")));
  });

  it("scores +30 for unknown spender", () => {
    const result = calculateRisk([
      { method: "approve", isUnlimitedApproval: false, spenderKnown: false, timestamp: 1000 },
    ]);
    assert.ok(result.totalScore >= 30);
    assert.ok(result.factors.some((f) => f.reason.includes("unknown")));
  });

  it("scores +20 for >3 active approvals", () => {
    const result = calculateRisk([
      { method: "approve", isUnlimitedApproval: false, spenderKnown: true, timestamp: 1000 },
      { method: "approve", isUnlimitedApproval: false, spenderKnown: true, timestamp: 2000 },
      { method: "approve", isUnlimitedApproval: false, spenderKnown: true, timestamp: 3000 },
      { method: "approve", isUnlimitedApproval: false, spenderKnown: true, timestamp: 4000 },
    ]);
    assert.ok(result.totalScore >= 20);
    assert.ok(result.factors.some((f) => f.reason.includes("active approvals")));
  });

  it("scores +50 for immediate drain (transfer within 2min of approval)", () => {
    const now = Date.now();
    const result = calculateRisk([
      { method: "approve", isUnlimitedApproval: false, spenderKnown: true, timestamp: now },
      { method: "transferFrom", isUnlimitedApproval: false, spenderKnown: true, timestamp: now + 60_000 },
    ]);
    assert.ok(result.totalScore >= 50);
    assert.ok(result.factors.some((f) => f.reason.includes("drain")));
  });

  it("caps total score at 100", () => {
    const now = Date.now();
    const result = calculateRisk([
      { method: "approve", isUnlimitedApproval: true, spenderKnown: false, timestamp: now },
      { method: "approve", isUnlimitedApproval: true, spenderKnown: false, timestamp: now + 1000 },
      { method: "approve", isUnlimitedApproval: true, spenderKnown: false, timestamp: now + 2000 },
      { method: "approve", isUnlimitedApproval: true, spenderKnown: false, timestamp: now + 3000 },
      { method: "transferFrom", isUnlimitedApproval: false, spenderKnown: false, timestamp: now + 5000 },
    ]);
    assert.ok(result.totalScore <= 100);
  });

  it("returns critical level for high scores", () => {
    const result = calculateRisk([
      { method: "approve", isUnlimitedApproval: true, spenderKnown: false, timestamp: 1000 },
    ]);
    assert.equal(result.level, "critical");
  });
});

// ════════════════════════════════════════
// WALLETCONNECT ALLOWLIST
// ════════════════════════════════════════

describe("WalletConnect Allowlist – checkAllowlist", () => {
  it("allows eth_chainId as SAFE_READONLY", () => {
    const result = checkAllowlist("eth_chainId");
    assert.equal(result.allowed, true);
    if (result.allowed) assert.equal(result.classification, "SAFE_READONLY");
  });

  it("allows eth_accounts as SAFE_READONLY", () => {
    const result = checkAllowlist("eth_accounts");
    assert.equal(result.allowed, true);
    if (result.allowed) assert.equal(result.classification, "SAFE_READONLY");
  });

  it("allows personal_sign as SAFE_OFFCHAIN_SIGNATURE", () => {
    const result = checkAllowlist("personal_sign");
    assert.equal(result.allowed, true);
    if (result.allowed) assert.equal(result.classification, "SAFE_OFFCHAIN_SIGNATURE");
  });

  it("allows eth_signTypedData_v4 as SAFE_OFFCHAIN_SIGNATURE", () => {
    const result = checkAllowlist("eth_signTypedData_v4");
    assert.equal(result.allowed, true);
    if (result.allowed) assert.equal(result.classification, "SAFE_OFFCHAIN_SIGNATURE");
  });

  it("BLOCKS eth_sendTransaction", () => {
    const result = checkAllowlist("eth_sendTransaction");
    assert.equal(result.allowed, false);
    if (!result.allowed) assert.ok(result.reason.includes("BLOCKED"));
  });

  it("BLOCKS eth_signTransaction", () => {
    const result = checkAllowlist("eth_signTransaction");
    assert.equal(result.allowed, false);
    if (!result.allowed) assert.ok(result.reason.includes("BLOCKED"));
  });

  it("BLOCKS wallet_sendCalls", () => {
    const result = checkAllowlist("wallet_sendCalls");
    assert.equal(result.allowed, false);
    if (!result.allowed) assert.ok(result.reason.includes("BLOCKED"));
  });

  it("BLOCKS eth_sendRawTransaction", () => {
    const result = checkAllowlist("eth_sendRawTransaction");
    assert.equal(result.allowed, false);
  });

  it("BLOCKS unknown methods", () => {
    const result = checkAllowlist("some_random_method");
    assert.equal(result.allowed, false);
    if (!result.allowed) assert.ok(result.reason.includes("not in the allowlist"));
  });
});

// ════════════════════════════════════════
// ATTESTATION VALIDATION
// ════════════════════════════════════════

describe("Attestation Payload Validation", () => {
  const validPayload = {
    domain: {
      name: "Safecryptoproof Education",
      version: "1",
      chainId: 1,
      verifyingContract: "0x0000000000000000000000000000000000000000",
    },
    types: {
      EducationAttestation: [
        { name: "sessionId", type: "string" },
        { name: "wallet", type: "address" },
        { name: "timestamp", type: "uint256" },
        { name: "statement", type: "string" },
      ],
    },
    primaryType: "EducationAttestation",
    message: {
      sessionId: "test-session-123",
      wallet: "0xABCDabcdABCDabcdABCDabcdABCDabcdABCDabcd",
      timestamp: "1700000000",
      statement: "I participated in this education session",
    },
  };

  it("accepts valid EducationAttestation payload", () => {
    const result = validateAttestationPayload(
      validPayload,
      "test-session-123",
      "0xABCDabcdABCDabcdABCDabcdABCDabcdABCDabcd"
    );
    assert.equal(result.valid, true);
  });

  it("rejects wrong domain name", () => {
    const bad = { ...validPayload, domain: { ...validPayload.domain, name: "Evil App" } };
    const result = validateAttestationPayload(bad, "test-session-123", "0xABCD...");
    assert.equal(result.valid, false);
    assert.ok(result.reason?.includes("domain"));
  });

  it("rejects wrong session ID", () => {
    const result = validateAttestationPayload(
      validPayload,
      "wrong-session",
      "0xABCDabcdABCDabcdABCDabcdABCDabcdABCDabcd"
    );
    assert.equal(result.valid, false);
    assert.ok(result.reason?.includes("Session ID"));
  });

  it("rejects wrong wallet address", () => {
    const result = validateAttestationPayload(
      validPayload,
      "test-session-123",
      "0x0000000000000000000000000000000000000000"
    );
    assert.equal(result.valid, false);
    assert.ok(result.reason?.includes("Wallet"));
  });

  it("rejects payload with dangerous fields (spender, value, etc.)", () => {
    const dangerousPayload = {
      ...validPayload,
      message: {
        ...validPayload.message,
        spender: "0x1111111111111111111111111111111111111111",
      },
    };
    const result = validateAttestationPayload(
      dangerousPayload,
      "test-session-123",
      "0xABCDabcdABCDabcdABCDabcdABCDabcdABCDabcd"
    );
    assert.equal(result.valid, false);
    assert.ok(result.reason?.includes("Dangerous"));
  });

  it("rejects payload with deadline field", () => {
    const dangerousPayload = {
      ...validPayload,
      message: {
        ...validPayload.message,
        deadline: "999999999999",
      },
    };
    const result = validateAttestationPayload(
      dangerousPayload,
      "test-session-123",
      "0xABCDabcdABCDabcdABCDabcdABCDabcdABCDabcd"
    );
    assert.equal(result.valid, false);
    assert.ok(result.reason?.includes("Dangerous"));
  });
});

// ════════════════════════════════════════
// REPORT HASH DETERMINISM
// ════════════════════════════════════════

describe("Report Hash – Deterministic keccak256", () => {
  it("produces same hash for same data", () => {
    const report = JSON.stringify({
      session: "test",
      events: [{ kind: "TX_MINED", ts: "2024-01-01T00:00:00Z" }],
      transactions: [{ txHash: "0xabc" }],
    });
    const hash1 = ethers.keccak256(ethers.toUtf8Bytes(report));
    const hash2 = ethers.keccak256(ethers.toUtf8Bytes(report));
    assert.equal(hash1, hash2);
  });

  it("produces different hash for different data", () => {
    const report1 = JSON.stringify({ session: "a" });
    const report2 = JSON.stringify({ session: "b" });
    const hash1 = ethers.keccak256(ethers.toUtf8Bytes(report1));
    const hash2 = ethers.keccak256(ethers.toUtf8Bytes(report2));
    assert.notEqual(hash1, hash2);
  });

  it("hash is 66 chars (0x + 64 hex)", () => {
    const report = JSON.stringify({ test: true });
    const hash = ethers.keccak256(ethers.toUtf8Bytes(report));
    assert.equal(hash.length, 66);
    assert.ok(hash.startsWith("0x"));
  });
});
