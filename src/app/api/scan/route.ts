import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { prisma } from "@/lib/prisma";
import { TOPICS, TOPIC_NAMES } from "@/lib/constants";

export async function POST(req: NextRequest) {
  try {
    const { address } = await req.json();

    if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
      return NextResponse.json({ error: "Valid Ethereum address required" }, { status: 400 });
    }

    const rpcUrl = process.env.NEXT_PUBLIC_RPC_HTTP_URL_MAINNET;
    if (!rpcUrl) {
      return NextResponse.json({ error: "RPC not configured" }, { status: 500 });
    }

    const provider = new ethers.JsonRpcProvider(rpcUrl);

    // Fetch ETH balance
    const balance = await provider.getBalance(address);

    // Fetch recent Approval logs for this address (as owner)
    const approvalFilter = {
      topics: [
        TOPICS.APPROVAL,
        ethers.zeroPadValue(address.toLowerCase(), 32),
      ],
      fromBlock: -10000, // last ~10k blocks
    };

    let approvalLogs: ethers.Log[] = [];
    try {
      approvalLogs = await provider.getLogs(approvalFilter);
    } catch {
      // Some RPCs limit log queries
    }

    // Look up labels for spender addresses
    const spenderAddresses = approvalLogs.map((log) => {
      if (log.topics[2]) {
        return "0x" + log.topics[2].slice(26).toLowerCase();
      }
      return null;
    }).filter(Boolean) as string[];

    const labels = await prisma.spenderLabel.findMany({
      where: {
        chainId: 1,
        address: { in: spenderAddresses },
      },
    });

    const labelMap = new Map(labels.map((l) => [l.address, l]));

    const approvals = approvalLogs.slice(-20).map((log) => {
      const spender = log.topics[2] ? "0x" + log.topics[2].slice(26).toLowerCase() : "unknown";
      const label = labelMap.get(spender);
      return {
        tokenContract: log.address.toLowerCase(),
        spender,
        spenderLabel: label?.label || null,
        spenderCategory: label?.category || null,
        blockNumber: log.blockNumber,
        transactionHash: log.transactionHash,
      };
    });

    // Generate proof hash
    const snapshot = {
      address: address.toLowerCase(),
      ethBalance: balance.toString(),
      approvalCount: approvalLogs.length,
      timestamp: new Date().toISOString(),
    };
    const proofHash = ethers.keccak256(ethers.toUtf8Bytes(JSON.stringify(snapshot)));

    return NextResponse.json({
      address: address.toLowerCase(),
      ethBalance: ethers.formatEther(balance),
      ethBalanceWei: balance.toString(),
      recentApprovals: approvals,
      totalApprovalLogs: approvalLogs.length,
      explorerUrl: `https://etherscan.io/address/${address}`,
      proofHash,
      snapshotTimestamp: snapshot.timestamp,
    });
  } catch (error) {
    console.error("Scan error:", error);
    return NextResponse.json({ error: "Scan failed" }, { status: 500 });
  }
}
