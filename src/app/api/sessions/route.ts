import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { EVENT_KINDS } from "@/lib/constants";

export async function GET() {
  try {
    await requireAdmin();
    const sessions = await prisma.session.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { events: true, transactions: true } },
      },
    });
    return NextResponse.json(sessions);
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const { title, notes, watchedAddress } = await req.json();

    if (!title || typeof title !== "string" || title.trim().length === 0) {
      return NextResponse.json({ error: "Title required" }, { status: 400 });
    }

    // Validate address if provided
    if (watchedAddress && !/^0x[a-fA-F0-9]{40}$/.test(watchedAddress)) {
      return NextResponse.json({ error: "Invalid Ethereum address" }, { status: 400 });
    }

    const publicSlug = randomBytes(6).toString("hex");

    const session = await prisma.session.create({
      data: {
        publicSlug,
        title: title.trim(),
        notes: notes?.trim() || null,
        watchedAddress: watchedAddress?.toLowerCase() || null,
        chainId: 1,
        events: {
          create: {
            kind: EVENT_KINDS.SESSION_CREATED,
            step: 0,
            payloadJson: JSON.stringify({ title, watchedAddress }),
          },
        },
      },
    });

    return NextResponse.json(session, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Session create error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
