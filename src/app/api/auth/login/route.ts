import { NextRequest, NextResponse } from "next/server";
import { authenticateAdmin, getSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json({ error: "Username and password required" }, { status: 400 });
    }

    const result = await authenticateAdmin(username, password);
    if (!result.success) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const session = await getSession();
    session.isAdmin = true;
    session.adminId = result.adminId;
    session.username = username;
    await session.save();

    return NextResponse.json({ success: true, username });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const session = await getSession();
    session.destroy();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const session = await getSession();
    return NextResponse.json({
      isAdmin: !!session.isAdmin,
      username: session.username || null,
    });
  } catch {
    return NextResponse.json({ isAdmin: false });
  }
}
