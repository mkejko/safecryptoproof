import { getIronSession, IronSession } from "iron-session";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

export interface SessionData {
  isAdmin?: boolean;
  adminId?: string;
  username?: string;
}

const sessionOptions = {
  password: process.env.SESSION_SECRET || "complex_password_at_least_32_characters_long_!!!",
  cookieName: "safecryptoproof_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge: 60 * 60 * 24, // 24 hours
  },
};

export async function getSession(): Promise<IronSession<SessionData>> {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}

export async function authenticateAdmin(
  username: string,
  password: string
): Promise<{ success: boolean; adminId?: string }> {
  const admin = await prisma.adminUser.findUnique({ where: { username } });
  if (!admin) return { success: false };

  const valid = await bcrypt.compare(password, admin.passwordHash);
  if (!valid) return { success: false };

  return { success: true, adminId: admin.id };
}

export async function requireAdmin(): Promise<SessionData> {
  const session = await getSession();
  if (!session.isAdmin) {
    throw new Error("Unauthorized");
  }
  return session;
}
