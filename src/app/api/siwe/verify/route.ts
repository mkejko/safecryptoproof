import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { validateNonce } from "@/lib/siwe";
import { prisma } from "@/lib/prisma";
import { EVENT_KINDS } from "@/lib/constants";

export async function POST(req: NextRequest) {
  try {
    const { sessionId, message, signature, address } = await req.json();

    if (!sessionId || !message || !signature || !address) {
      return NextResponse.json({ error: "All fields required" }, { status: 400 });
    }

    // Extract nonce from SIWE message
    const nonceMatch = message.match(/Nonce: ([a-f0-9]+)/);
    if (!nonceMatch) {
      return NextResponse.json({ error: "Invalid SIWE message format" }, { status: 400 });
    }
    const nonce = nonceMatch[1];

    // Validate nonce was issued by us
    if (!validateNonce(sessionId, nonce)) {
      return NextResponse.json({ error: "Invalid or expired nonce" }, { status: 400 });
    }

    // Verify signature
    const recoveredAddress = ethers.verifyMessage(message, signature);
    if (recoveredAddress.toLowerCase() !== address.toLowerCase()) {
      return NextResponse.json({ error: "Signature verification failed" }, { status: 400 });
    }

    // Store signature
    await prisma.signature.create({
      data: {
        sessionId,
        walletAddress: address.toLowerCase(),
        type: "SIWE",
        messageJson: JSON.stringify({ message }),
        signature,
      },
    });

    // Log event
    await prisma.sessionEvent.create({
      data: {
        sessionId,
        kind: EVENT_KINDS.SIWE_VERIFIED,
        payloadJson: JSON.stringify({
          address: address.toLowerCase(),
          nonce,
        }),
      },
    });

    return NextResponse.json({ verified: true, address: address.toLowerCase() });
  } catch (error) {
    console.error("SIWE verify error:", error);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
