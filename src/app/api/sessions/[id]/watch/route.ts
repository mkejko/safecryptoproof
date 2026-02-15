import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { EVENT_KINDS } from "@/lib/constants";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const { watchedAddress, action } = await req.json();

    if (action === "start") {
      if (!watchedAddress || !/^0x[a-fA-F0-9]{40}$/.test(watchedAddress)) {
        return NextResponse.json({ error: "Valid address required" }, { status: 400 });
      }

      const session = await prisma.session.update({
        where: { id },
        data: {
          watchedAddress: watchedAddress.toLowerCase(),
          status: "MONITORING",
        },
      });

      await prisma.sessionEvent.create({
        data: {
          sessionId: id,
          kind: EVENT_KINDS.WATCHED_ADDRESS_SET,
          payloadJson: JSON.stringify({ address: watchedAddress.toLowerCase() }),
        },
      });

      await prisma.sessionEvent.create({
        data: {
          sessionId: id,
          kind: EVENT_KINDS.MONITORING_STARTED,
          payloadJson: JSON.stringify({ address: watchedAddress.toLowerCase() }),
        },
      });

      return NextResponse.json(session);
    }

    if (action === "stop") {
      const session = await prisma.session.update({
        where: { id },
        data: { status: "PAUSED" },
      });

      await prisma.sessionEvent.create({
        data: {
          sessionId: id,
          kind: EVENT_KINDS.MONITORING_STOPPED,
        },
      });

      return NextResponse.json(session);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
