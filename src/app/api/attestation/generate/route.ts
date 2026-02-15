import { NextRequest, NextResponse } from "next/server";
import { ATTESTATION_DOMAIN, ATTESTATION_TYPES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const { sessionId, walletAddress, chainId } = await req.json();

    if (!sessionId || !walletAddress) {
      return NextResponse.json({ error: "sessionId and walletAddress required" }, { status: 400 });
    }

    if (!/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
      return NextResponse.json({ error: "Invalid address" }, { status: 400 });
    }

    const session = await prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const typedData = {
      domain: {
        ...ATTESTATION_DOMAIN,
        chainId: chainId || 1,
      },
      types: ATTESTATION_TYPES,
      primaryType: "EducationAttestation" as const,
      message: {
        sessionId: session.id,
        wallet: walletAddress,
        timestamp: Math.floor(Date.now() / 1000).toString(),
        statement: `I participated in SAFECRYPTOProof education session "${session.title}" and verified my wallet identity.`,
      },
    };

    return NextResponse.json({ typedData });
  } catch (error) {
    console.error("Attestation generate error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
