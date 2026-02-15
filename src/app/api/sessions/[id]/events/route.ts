import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const url = new URL(req.url);
    const after = url.searchParams.get("after");

    const where: Record<string, unknown> = { sessionId: id };
    if (after) {
      where.ts = { gt: new Date(after) };
    }

    const events = await prisma.sessionEvent.findMany({
      where,
      orderBy: { ts: "asc" },
      take: 200,
    });

    return NextResponse.json(events);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const { kind, step, payloadJson, decodedJson } = await req.json();

    if (!kind) {
      return NextResponse.json({ error: "kind required" }, { status: 400 });
    }

    const event = await prisma.sessionEvent.create({
      data: {
        sessionId: id,
        kind,
        step: step || 0,
        payloadJson: payloadJson ? JSON.stringify(payloadJson) : null,
        decodedJson: decodedJson ? JSON.stringify(decodedJson) : null,
      },
    });

    return NextResponse.json(event, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
