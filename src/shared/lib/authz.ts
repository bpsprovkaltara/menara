import { auth } from "@/infrastructure/auth";
import { AdminRole } from "@/generated/prisma/client";
import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";

const WRITE_ROLES: AdminRole[] = [AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN];

export async function requireSession(): Promise<Session | NextResponse> {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return session;
}

export async function requireWrite(): Promise<Session | NextResponse> {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!WRITE_ROLES.includes(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return session;
}

export async function requireRole(roles: AdminRole[]): Promise<Session | NextResponse> {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!roles.includes(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return session;
}

export async function requirePageRole(roles: AdminRole[]): Promise<Session> {
  const session = await auth();
  if (!session) redirect("/login");
  if (!roles.includes(session.user.role)) redirect("/dashboard");
  return session;
}
