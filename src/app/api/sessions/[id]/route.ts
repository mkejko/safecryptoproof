import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const session = await prisma.session.findUnique({
      where: { id },
      include: {
        events: { orderBy: { ts: "asc" } },
        transactions: {
          orderBy: { createdAt: "asc" },
          include: { logEvents: true },
        },
        walletConns: { orderBy: { connectedAt: "desc" } },
        signatures: { orderBy: { createdAt: "asc" } },
        _count: { select: { events: true, transactions: true, reports: true } },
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

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireAdmin();
    const { id } = params;
    const body = await req.json();

    const updateData: Record<string, unknown> = {};
    if (body.status) updateData.status = body.status;
    if (body.watchedAddress !== undefined) {
      if (body.watchedAddress && !/^0x[a-fA-F0-9]{40}$/.test(body.watchedAddress)) {
        return NextResponse.json({ error: "Invalid address" }, { status: 400 });
      }
      updateData.watchedAddress = body.watchedAddress?.toLowerCase() || null;
    }
    if (body.title) updateData.title = body.title;
    if (body.notes !== undefined) updateData.notes = body.notes;

    const session = await prisma.session.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(session);
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
