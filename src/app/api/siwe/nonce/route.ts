import { NextRequest, NextResponse } from "next/server";
import { generateNonce, buildSiweMessage } from "@/lib/siwe";
import { prisma } from "@/lib/prisma";
import { EVENT_KINDS } from "@/lib/constants";

export async function POST(req: NextRequest) {
  try {
    const { sessionId, address, chainId } = await req.json();

    if (!sessionId || !address) {
      return NextResponse.json({ error: "sessionId and address required" }, { status: 400 });
    }

    if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
      return NextResponse.json({ error: "Invalid address" }, { status: 400 });
    }

    const session = await prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const nonce = generateNonce(sessionId);
    const domain = new URL(process.env.NEXT_PUBLIC_APP_BASE_URL || "http://localhost:3000").host;
    const uri = process.env.NEXT_PUBLIC_APP_BASE_URL || "http://localhost:3000";

    const message = buildSiweMessage({
      domain,
      address,
      uri,
      nonce,
      chainId: chainId || 1,
    });

    await prisma.sessionEvent.create({
      data: {
        sessionId,
        kind: EVENT_KINDS.SIWE_NONCE_ISSUED,
        payloadJson: JSON.stringify({ nonce, address }),
      },
    });

    return NextResponse.json({ message, nonce });
  } catch (error) {
    console.error("SIWE nonce error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
