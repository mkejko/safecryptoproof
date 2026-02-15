import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { validateAttestationPayload } from "@/lib/walletconnect";
import { ATTESTATION_DOMAIN, ATTESTATION_TYPES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { EVENT_KINDS } from "@/lib/constants";

export async function POST(req: NextRequest) {
  try {
    const { sessionId, walletAddress, typedData, signature } = await req.json();

    if (!sessionId || !walletAddress || !typedData || !signature) {
      return NextResponse.json({ error: "All fields required" }, { status: 400 });
    }

    // Strict schema validation
    const validation = validateAttestationPayload(typedData, sessionId, walletAddress);
    if (!validation.valid) {
      // Log blocked attempt
      await prisma.sessionEvent.create({
        data: {
          sessionId,
          kind: EVENT_KINDS.SECURITY_BLOCKED,
          payloadJson: JSON.stringify({
            method: "eth_signTypedData_v4",
            reason: validation.reason,
            attempted: "attestation_verify",
          }),
        },
      });
      return NextResponse.json(
        { error: `Schema validation failed: ${validation.reason}` },
        { status: 400 }
      );
    }

    // Verify EIP-712 signature
    const domain = { ...ATTESTATION_DOMAIN, chainId: typedData.domain.chainId };
    const recoveredAddress = ethers.verifyTypedData(
      domain,
      ATTESTATION_TYPES,
      typedData.message,
      signature
    );

    if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
      return NextResponse.json({ error: "Signature verification failed" }, { status: 400 });
    }

    // Store signature
    await prisma.signature.create({
      data: {
        sessionId,
        walletAddress: walletAddress.toLowerCase(),
        type: "ATTESTATION",
        messageJson: JSON.stringify(typedData),
        signature,
      },
    });

    // Log event
    await prisma.sessionEvent.create({
      data: {
        sessionId,
        kind: EVENT_KINDS.TYPED_DATA_DEMO_VERIFIED,
        payloadJson: JSON.stringify({
          address: walletAddress.toLowerCase(),
          statement: typedData.message.statement,
        }),
      },
    });

    return NextResponse.json({ verified: true });
  } catch (error) {
    console.error("Attestation verify error:", error);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
