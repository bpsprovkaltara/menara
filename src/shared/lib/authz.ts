import { auth } from "@/infrastructure/auth";
import { AppRole } from "@/generated/prisma/client";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import {
  AuthenticationError,
  AuthorizationError,
} from "@/core/errors/domain-error";
import { HR_READ_ROLES, WRITE_ROLES } from "@/shared/lib/roles";
import { resolveKepalaUnitScope } from "@/shared/lib/kepala-scope";

const DASHBOARD_ROLES: AppRole[] = [
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
  AppRole.KEPALA,
];

async function refreshSessionUser(session: Session): Promise<Session | null> {
  // Lazy import keeps pure authorization helpers usable in tests without a DB URL.
  const { prisma } = await import("@/infrastructure/database/prisma/client");
  const currentUser = await prisma.user.findFirst({
    where: { id: session.user.id, isActive: true, deletedAt: null },
    select: { activeRole: true },
  });
  if (!currentUser) return null;
  return {
    ...session,
    user: { ...session.user, role: currentUser.activeRole },
  };
}

/**
 * Guard jalur HTTP-API. Melempar `DomainError` terketik; ditangkap
 * `withErrorMapping` → envelope `{ error, code }` seragam.
 */
export async function requireSession(): Promise<Session> {
  const session = await auth();
  if (!session) throw new AuthenticationError();
  const refreshed = await refreshSessionUser(session);
  if (!refreshed) throw new AuthenticationError("Akun tidak aktif.");
  return refreshed;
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
  const rawSession = await auth();
  if (!rawSession) redirect("/login");
  const session = await refreshSessionUser(rawSession);
  if (!session) redirect("/login");
  if (!roles.includes(session.user.role)) redirect("/dashboard");
  return session;
}

/**
 * Scope satker untuk sesi saat ini. `null` = tanpa batas (SUPER_ADMIN/ADMIN).
 * `string[]` = dibatasi ke subtree yang dipimpin KEPALA (bisa kosong kalau
 * `kepalaId` belum di-set di UnitKerja manapun — caller wajib tampilkan
 * empty state eksplisit untuk kasus ini, bukan tabel kosong senyap).
 */
export async function resolveUnitScopeForSession(
  session: Session
): Promise<string[] | null> {
  if (session.user.role !== AppRole.KEPALA) return null;
  const { prisma } = await import("@/infrastructure/database/prisma/client");
  return resolveKepalaUnitScope(prisma, session.user.pegawaiId);
}
