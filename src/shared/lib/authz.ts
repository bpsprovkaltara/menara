import { auth } from "@/infrastructure/auth";
import { AppRole } from "@/generated/prisma/client";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import {
  AuthenticationError,
  AuthorizationError,
} from "@/core/errors/domain-error";
import { HR_READ_ROLES, WRITE_ROLES } from "@/shared/lib/roles";

const DASHBOARD_ROLES: AppRole[] = [
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
  AppRole.KEPALA,
];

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

export async function requireRole(roles: AppRole[]): Promise<Session> {
  const session = await requireSession();
  if (!roles.includes(session.user.role)) {
    throw new AuthorizationError();
  }
  return session;
}

export async function requireHrRead(): Promise<Session> {
  return requireRole(HR_READ_ROLES);
}

export async function requireDashboardRead(): Promise<Session> {
  return requireRole(DASHBOARD_ROLES);
}

export async function requirePageRole(roles: AppRole[]): Promise<Session> {
  const session = await auth();
  if (!session) redirect("/login");
  if (!roles.includes(session.user.role)) redirect("/dashboard");
  return session;
}
