import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireAdmin();
    const { id } = params;

    const session = await prisma.session.findUnique({
      where: { id },
      include: {
        events: { orderBy: { ts: "asc" } },
        transactions: {
          orderBy: { createdAt: "asc" },
          include: { logEvents: true },
        },
        walletConns: true,
        signatures: true,
      },
    });

    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const reportData = {
      generatedAt: new Date().toISOString(),
      session: {
        id: session.id,
        slug: session.publicSlug,
        title: session.title,
        status: session.status,
        watchedAddress: session.watchedAddress,
        chainId: session.chainId,
        createdAt: session.createdAt,
      },
      events: session.events.map((e) => ({
        ts: e.ts,
        kind: e.kind,
        step: e.step,
        payload: e.payloadJson ? JSON.parse(e.payloadJson) : null,
        decoded: e.decodedJson ? JSON.parse(e.decodedJson) : null,
      })),
      transactions: session.transactions.map((tx) => ({
        hash: tx.txHash,
        status: tx.status,
        from: tx.from,
        to: tx.to,
        value: tx.value,
        blockNumber: tx.blockNumber,
        confirmations: tx.confirmations,
        decoded: tx.decodedJson ? JSON.parse(tx.decodedJson) : null,
        logs: tx.logEvents.map((log) => ({
          address: log.address,
          topic0: log.topic0,
          decoded: log.decodedJson ? JSON.parse(log.decodedJson) : null,
        })),
      })),
      walletConnections: session.walletConns.map((wc) => ({
        address: wc.walletAddress,
        chainId: wc.chainId,
        connectedAt: wc.connectedAt,
        disconnectedAt: wc.disconnectedAt,
      })),
      signatureCount: session.signatures.length,
    };

    // Deterministic JSON for hashing
    const reportJson = JSON.stringify(reportData, null, 2);
    const reportHash = ethers.keccak256(ethers.toUtf8Bytes(reportJson));

    // Store report
    await prisma.report.create({
      data: {
        sessionId: id,
        reportJson,
        reportHash,
      },
    });

    // Log event
    await prisma.sessionEvent.create({
      data: {
        sessionId: id,
        kind: "REPORT_GENERATED",
        payloadJson: JSON.stringify({ reportHash }),
      },
    });

    return NextResponse.json({
      report: reportData,
      reportHash,
      downloadJson: reportJson,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Export error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
