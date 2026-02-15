/**
 * SAFECRYPTOProof Worker
 *
 * Monitors watched addresses for active sessions.
 * Detects pending (best-effort) and mined transactions.
 * Decodes calldata and logs, writes to Postgres, publishes to WS server.
 *
 * Usage: npx tsx src/worker/index.ts
 * Or via package.json: npm run worker
 */

import { ethers } from "ethers";
import { PrismaClient } from "@prisma/client";

// We can't import from @/lib with tsx directly, so we inline the needed constants
// In a real setup you'd use tsconfig paths aliasing with a bundler.

const SELECTORS: Record<string, string> = {
  "0x095ea7b3": "approve(address,uint256)",
  "0xa9059cbb": "transfer(address,uint256)",
  "0x23b872dd": "transferFrom(address,address,uint256)",
  "0xd505accf": "permit(address,address,uint256,uint256,uint8,bytes32,bytes32)",
};

const APPROVAL_TOPIC = ethers.id("Approval(address,address,uint256)");
const TRANSFER_TOPIC = ethers.id("Transfer(address,address,uint256)");
const MAX_UINT256 = ethers.MaxUint256;
const CONFIRMATION_THRESHOLDS = [1, 3, 6, 12];

const prisma = new PrismaClient();

const RPC_HTTP = process.env.NEXT_PUBLIC_RPC_HTTP_URL_MAINNET || process.env.RPC_HTTP_URL_MAINNET;
const RPC_WS = process.env.NEXT_PUBLIC_RPC_WS_URL_MAINNET || process.env.RPC_WS_URL_MAINNET;
const WS_PUBLISH_URL = process.env.WORKER_WS_PUBLISH_URL || "http://localhost:3001/publish";
const WS_SECRET = process.env.WORKER_PUBLISH_SECRET || "dev-secret";
const POLL_INTERVAL = parseInt(process.env.WORKER_POLL_INTERVAL || "12000", 10); // ~1 block

let httpProvider: ethers.JsonRpcProvider;
let wsProvider: ethers.WebSocketProvider | null = null;

const erc20Iface = new ethers.Interface([
  "function approve(address spender, uint256 value)",
  "function transfer(address to, uint256 value)",
  "function transferFrom(address from, address to, uint256 value)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
]);

// ──── WS Publish Helper ────
async function publishToWS(sessionSlug: string, event: any) {
  try {
    await fetch(WS_PUBLISH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${WS_SECRET}`,
      },
      body: JSON.stringify({ slug: sessionSlug, event }),
    });
  } catch (e) {
    // WS server might not be running; non-fatal
  }
}

// ──── Decode Transaction Input ────
function decodeTxInput(input: string): any | null {
  if (!input || input === "0x" || input.length < 10) return null;
  const selector = input.slice(0, 10).toLowerCase();
  const methodName = SELECTORS[selector];
  if (!methodName) return { selector, method: "unknown", params: {}, warnings: [] };

  try {
    const decoded = erc20Iface.decodeFunctionData(methodName.split("(")[0], input);
    const params: Record<string, string> = {};
    const warnings: string[] = [];

    if (selector === "0x095ea7b3") {
      params.spender = decoded[0];
      params.value = decoded[1].toString();
      if (BigInt(decoded[1]) === MAX_UINT256) {
        params.valueFormatted = "UNLIMITED (MAX_UINT256)";
        warnings.push("Unlimited approval detected");
      }
    } else if (selector === "0xa9059cbb") {
      params.to = decoded[0];
      params.value = decoded[1].toString();
    } else if (selector === "0x23b872dd") {
      params.from = decoded[0];
      params.to = decoded[1];
      params.value = decoded[2].toString();
    }

    return {
      selector,
      method: methodName,
      params,
      isUnlimitedApproval: selector === "0x095ea7b3" && BigInt(decoded[1]) === MAX_UINT256,
      warnings,
    };
  } catch {
    return { selector, method: methodName || "unknown", params: {}, warnings: ["Decode failed"] };
  }
}

// ──── Decode Logs ────
function decodeLogs(logs: ethers.Log[]): any[] {
  const decoded: any[] = [];
  for (const log of logs) {
    const t0 = log.topics[0];
    if (t0 === APPROVAL_TOPIC || t0 === TRANSFER_TOPIC) {
      try {
        const parsed = erc20Iface.parseLog({ topics: log.topics as string[], data: log.data });
        if (!parsed) continue;
        const params: Record<string, string> = {};
        const warnings: string[] = [];

        if (parsed.name === "Approval") {
          params.owner = parsed.args[0];
          params.spender = parsed.args[1];
          params.value = parsed.args[2].toString();
          if (BigInt(parsed.args[2]) === MAX_UINT256) {
            params.valueFormatted = "UNLIMITED";
            warnings.push("Unlimited approval");
          }
        } else if (parsed.name === "Transfer") {
          params.from = parsed.args[0];
          params.to = parsed.args[1];
          params.value = parsed.args[2].toString();
        }

        decoded.push({
          address: log.address,
          eventName: parsed.name,
          params,
          isUnlimitedApproval:
            parsed.name === "Approval" && BigInt(parsed.args[2]) === MAX_UINT256,
          warnings,
          topic0: t0,
          logIndex: log.index,
        });
      } catch {
        // not a matching event
      }
    }
  }
  return decoded;
}

// ──── Process Mined Transaction ────
async function processMinedTx(
  tx: ethers.TransactionResponse,
  receipt: ethers.TransactionReceipt,
  session: { id: string; publicSlug: string }
) {
  const decodedInput = decodeTxInput(tx.data);
  const decodedLogs = decodeLogs(receipt.logs as ethers.Log[]);

  // Upsert transaction
  const txRecord = await prisma.transaction.upsert({
    where: { txHash: tx.hash },
    update: {
      status: receipt.status === 1 ? "MINED" : "FAILED",
      blockNumber: receipt.blockNumber,
      minedAt: new Date(),
      confirmations: 1,
      decodedJson: decodedInput ? JSON.stringify(decodedInput) : null,
      rawJson: JSON.stringify({
        hash: tx.hash,
        from: tx.from,
        to: tx.to,
        value: tx.value.toString(),
        nonce: tx.nonce,
        gasLimit: tx.gasLimit.toString(),
        gasPrice: tx.gasPrice?.toString(),
        maxFeePerGas: tx.maxFeePerGas?.toString(),
        maxPriorityFeePerGas: tx.maxPriorityFeePerGas?.toString(),
        blockNumber: receipt.blockNumber,
        status: receipt.status,
      }),
    },
    create: {
      sessionId: session.id,
      chainId: 1,
      txHash: tx.hash,
      status: receipt.status === 1 ? "MINED" : "FAILED",
      from: tx.from.toLowerCase(),
      to: tx.to?.toLowerCase() || "",
      value: tx.value.toString(),
      input: tx.data,
      nonce: tx.nonce,
      gasLimit: tx.gasLimit.toString(),
      gasPrice: tx.gasPrice?.toString(),
      maxFeePerGas: tx.maxFeePerGas?.toString(),
      maxPriorityFeePerGas: tx.maxPriorityFeePerGas?.toString(),
      blockNumber: receipt.blockNumber,
      minedAt: new Date(),
      confirmations: 1,
      decodedJson: decodedInput ? JSON.stringify(decodedInput) : null,
      rawJson: JSON.stringify({
        hash: tx.hash,
        from: tx.from,
        to: tx.to,
        value: tx.value.toString(),
      }),
    },
  });

  // Store log events
  for (const dl of decodedLogs) {
    await prisma.logEvent.create({
      data: {
        txId: txRecord.id,
        address: dl.address,
        topic0: dl.topic0,
        topicsJson: "[]",
        data: "",
        decodedJson: JSON.stringify(dl),
      },
    });

    // Create session event for Approval/Transfer
    const kind = dl.eventName === "Approval" ? "LOG_APPROVAL" : "LOG_TRANSFER";
    await prisma.sessionEvent.create({
      data: {
        sessionId: session.id,
        kind,
        payloadJson: JSON.stringify({ txHash: tx.hash, logIndex: dl.logIndex }),
        decodedJson: JSON.stringify(dl),
      },
    });

    await publishToWS(session.publicSlug, {
      type: kind,
      txHash: tx.hash,
      decoded: dl,
      ts: new Date().toISOString(),
    });
  }

  // Session event for mined tx
  await prisma.sessionEvent.create({
    data: {
      sessionId: session.id,
      kind: "TX_MINED",
      payloadJson: JSON.stringify({ txHash: tx.hash, blockNumber: receipt.blockNumber }),
      decodedJson: decodedInput ? JSON.stringify(decodedInput) : null,
    },
  });

  await publishToWS(session.publicSlug, {
    type: "TX_MINED",
    txHash: tx.hash,
    blockNumber: receipt.blockNumber,
    decoded: decodedInput,
    ts: new Date().toISOString(),
  });

  console.log(`  [MINED] ${tx.hash} block=${receipt.blockNumber}`);
  return txRecord;
}

// ──── Track Confirmations ────
async function trackConfirmations() {
  const pendingConfirmations = await prisma.transaction.findMany({
    where: {
      status: { in: ["MINED", "CONFIRMED"] },
      confirmations: { lt: 12 },
      blockNumber: { not: null },
    },
    include: { session: true },
  });

  if (pendingConfirmations.length === 0) return;

  const currentBlock = await httpProvider.getBlockNumber();

  for (const tx of pendingConfirmations) {
    if (!tx.blockNumber) continue;
    const confs = currentBlock - tx.blockNumber + 1;
    if (confs <= tx.confirmations) continue;

    const newStatus = confs >= 12 ? "CONFIRMED" : "MINED";
    await prisma.transaction.update({
      where: { id: tx.id },
      data: { confirmations: confs, status: newStatus },
    });

    // Log events at thresholds
    for (const threshold of CONFIRMATION_THRESHOLDS) {
      if (confs >= threshold && tx.confirmations < threshold) {
        await prisma.sessionEvent.create({
          data: {
            sessionId: tx.sessionId,
            kind: "TX_CONFIRMED",
            payloadJson: JSON.stringify({
              txHash: tx.txHash,
              confirmations: threshold,
            }),
          },
        });

        await publishToWS(tx.session.publicSlug, {
          type: "TX_CONFIRMED",
          txHash: tx.txHash,
          confirmations: threshold,
          ts: new Date().toISOString(),
        });

        console.log(`  [CONF] ${tx.txHash} confirmations=${threshold}`);
      }
    }
  }
}

// ──── Polling-Based Block Scanner ────
let lastProcessedBlock = 0;

async function pollBlocks() {
  const sessions = await prisma.session.findMany({
    where: { status: "MONITORING", watchedAddress: { not: null } },
  });

  if (sessions.length === 0) return;

  const currentBlock = await httpProvider.getBlockNumber();
  if (lastProcessedBlock === 0) {
    lastProcessedBlock = currentBlock - 1;
  }

  if (currentBlock <= lastProcessedBlock) return;

  const watchedAddrs = new Set(
    sessions.map((s) => s.watchedAddress!.toLowerCase())
  );

  for (let bn = lastProcessedBlock + 1; bn <= currentBlock; bn++) {
    let block: ethers.Block | null;
    try {
      block = await httpProvider.getBlock(bn, true);
    } catch {
      console.warn(`  Failed to fetch block ${bn}`);
      break;
    }
    if (!block || !block.prefetchedTransactions) continue;

    for (const tx of block.prefetchedTransactions) {
      const fromMatch = watchedAddrs.has(tx.from.toLowerCase());
      const toMatch = tx.to && watchedAddrs.has(tx.to.toLowerCase());

      if (!fromMatch && !toMatch) continue;

      // Find which session(s) this tx belongs to
      const matchedSessions = sessions.filter(
        (s) =>
          s.watchedAddress!.toLowerCase() === tx.from.toLowerCase() ||
          (tx.to && s.watchedAddress!.toLowerCase() === tx.to.toLowerCase())
      );

      for (const session of matchedSessions) {
        // Check if already processed
        const exists = await prisma.transaction.findUnique({
          where: { txHash: tx.hash },
        });
        if (exists) continue;

        console.log(`  [FOUND] tx=${tx.hash} block=${bn} session=${session.publicSlug}`);

        try {
          const receipt = await httpProvider.getTransactionReceipt(tx.hash);
          if (receipt) {
            await processMinedTx(tx, receipt, session);
          }
        } catch (e) {
          console.error(`  Error processing tx ${tx.hash}:`, e);
        }
      }
    }

    lastProcessedBlock = bn;
  }
}

// ──── WebSocket Pending Tx Detection (Best Effort) ────
async function setupWsPendingDetection() {
  if (!RPC_WS) {
    console.log("[WORKER] No WS RPC URL configured; skipping pending tx subscription");
    return;
  }

  try {
    wsProvider = new ethers.WebSocketProvider(RPC_WS);
    console.log("[WORKER] WebSocket provider connected for pending tx detection");

    // Subscribe to pending transactions
    // Note: Most public WS endpoints don't support newPendingTransactions
    // This is best-effort - works with full nodes / Alchemy / Infura paid tiers
    wsProvider.on("pending", async (txHash: string) => {
      try {
        const sessions = await prisma.session.findMany({
          where: { status: "MONITORING", watchedAddress: { not: null } },
        });
        if (sessions.length === 0) return;

        const tx = await httpProvider.getTransaction(txHash);
        if (!tx) return;

        const watchedAddrs = new Set(sessions.map((s) => s.watchedAddress!.toLowerCase()));
        const fromMatch = watchedAddrs.has(tx.from.toLowerCase());
        const toMatch = tx.to && watchedAddrs.has(tx.to.toLowerCase());

        if (!fromMatch && !toMatch) return;

        const matchedSessions = sessions.filter(
          (s) =>
            s.watchedAddress!.toLowerCase() === tx.from.toLowerCase() ||
            (tx.to && s.watchedAddress!.toLowerCase() === tx.to.toLowerCase())
        );

        for (const session of matchedSessions) {
          const exists = await prisma.transaction.findUnique({
            where: { txHash: tx.hash },
          });
          if (exists) continue;

          const decodedInput = decodeTxInput(tx.data);

          await prisma.transaction.create({
            data: {
              sessionId: session.id,
              chainId: 1,
              txHash: tx.hash,
              status: "PENDING",
              from: tx.from.toLowerCase(),
              to: tx.to?.toLowerCase() || "",
              value: tx.value.toString(),
              input: tx.data,
              nonce: tx.nonce,
              gasLimit: tx.gasLimit.toString(),
              gasPrice: tx.gasPrice?.toString(),
              maxFeePerGas: tx.maxFeePerGas?.toString(),
              maxPriorityFeePerGas: tx.maxPriorityFeePerGas?.toString(),
              decodedJson: decodedInput ? JSON.stringify(decodedInput) : null,
              rawJson: JSON.stringify({ hash: tx.hash, from: tx.from, to: tx.to }),
            },
          });

          await prisma.sessionEvent.create({
            data: {
              sessionId: session.id,
              kind: "TX_PENDING",
              payloadJson: JSON.stringify({ txHash: tx.hash }),
              decodedJson: decodedInput ? JSON.stringify(decodedInput) : null,
            },
          });

          await publishToWS(session.publicSlug, {
            type: "TX_PENDING",
            txHash: tx.hash,
            from: tx.from,
            to: tx.to,
            decoded: decodedInput,
            ts: new Date().toISOString(),
          });

          console.log(`  [PENDING] ${tx.hash} session=${session.publicSlug}`);
        }
      } catch {
        // Non-fatal
      }
    });
  } catch (e) {
    console.warn("[WORKER] WebSocket pending detection unavailable:", e);
  }
}

// ──── Main Loop ────
async function main() {
  console.log("═══════════════════════════════════════════════");
  console.log("  SAFECRYPTOProof Worker Starting");
  console.log("═══════════════════════════════════════════════");

  if (!RPC_HTTP) {
    console.error("[WORKER] FATAL: No RPC HTTP URL configured. Set RPC_HTTP_URL_MAINNET or NEXT_PUBLIC_RPC_HTTP_URL_MAINNET");
    process.exit(1);
  }

  httpProvider = new ethers.JsonRpcProvider(RPC_HTTP);

  const network = await httpProvider.getNetwork();
  console.log(`[WORKER] Connected to chain ${network.chainId} via HTTP`);

  // Best-effort WS for pending tx
  await setupWsPendingDetection();

  // Main polling loop
  console.log(`[WORKER] Polling every ${POLL_INTERVAL}ms for new blocks`);

  const tick = async () => {
    try {
      await pollBlocks();
      await trackConfirmations();
    } catch (e) {
      console.error("[WORKER] Poll error:", e);
    }
  };

  // Initial tick
  await tick();

  // Continuous polling
  setInterval(tick, POLL_INTERVAL);

  // Graceful shutdown
  const shutdown = async () => {
    console.log("\n[WORKER] Shutting down...");
    if (wsProvider) {
      wsProvider.destroy();
    }
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((e) => {
  console.error("[WORKER] Fatal error:", e);
  process.exit(1);
});
