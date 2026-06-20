import { auth } from "@/infrastructure/auth";
import { AdminRole } from "@/generated/prisma/client";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import {
  AuthenticationError,
  AuthorizationError,
} from "@/core/errors/domain-error";

const WRITE_ROLES: AdminRole[] = [AdminRole.SUPER_ADMIN, AdminRole.HR_ADMIN];

/**
 * Guard jalur HTTP-API. Melempar `DomainError` terketik; ditangkap
 * `withErrorMapping` → envelope `{ error, code }` seragam.
 */
export async function requireSession(): Promise<Session> {
  const session = await auth();
  if (!session) throw new AuthenticationError();
  return session;
}

export async function requireWrite(): Promise<Session> {
  const session = await requireSession();
  if (!WRITE_ROLES.includes(session.user.role)) {
    throw new AuthorizationError();
  }
  return session;
}

export async function requireRole(roles: AdminRole[]): Promise<Session> {
  const session = await requireSession();
  if (!roles.includes(session.user.role)) {
    throw new AuthorizationError();
  }
  return session;
}

export async function requirePageRole(roles: AdminRole[]): Promise<Session> {
  const session = await auth();
  if (!session) redirect("/login");
  if (!roles.includes(session.user.role)) redirect("/dashboard");
  return session;
}
