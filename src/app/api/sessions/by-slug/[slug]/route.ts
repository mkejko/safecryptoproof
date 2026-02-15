import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const { slug } = params;

    const session = await prisma.session.findUnique({
      where: { publicSlug: slug },
      include: {
        events: { orderBy: { ts: "asc" } },
        transactions: {
          orderBy: { createdAt: "asc" },
          include: { logEvents: true },
        },
        walletConns: { orderBy: { connectedAt: "desc" } },
        signatures: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    return NextResponse.json(session);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
