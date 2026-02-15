import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const address = url.searchParams.get("address");
    const chainId = parseInt(url.searchParams.get("chainId") || "1");

    const where: Record<string, unknown> = { chainId };
    if (address) where.address = address.toLowerCase();

    const labels = await prisma.spenderLabel.findMany({ where, orderBy: { label: "asc" } });
    return NextResponse.json(labels);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const { address, label, category, chainId } = await req.json();

    if (!address || !label) {
      return NextResponse.json({ error: "address and label required" }, { status: 400 });
    }

    if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
      return NextResponse.json({ error: "Invalid address" }, { status: 400 });
    }

    const spenderLabel = await prisma.spenderLabel.upsert({
      where: {
        chainId_address: {
          chainId: chainId || 1,
          address: address.toLowerCase(),
        },
      },
      update: { label, category: category || null },
      create: {
        chainId: chainId || 1,
        address: address.toLowerCase(),
        label,
        category: category || null,
      },
    });

    return NextResponse.json(spenderLabel, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
