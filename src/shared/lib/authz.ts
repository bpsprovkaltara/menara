import { auth } from "@/infrastructure/auth";
import { AppRole, type StatusPegawai } from "@/generated/prisma/client";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import {
  AuthenticationError,
  AuthorizationError,
} from "@/core/errors/domain-error";
import {
  DASHBOARD_ROLES,
  HR_READ_ROLES,
  SESSION_ELIGIBLE_PEGAWAI_STATUSES,
  WRITE_ROLES,
} from "@/shared/lib/roles";
import { resolveKepalaUnitScope } from "@/shared/lib/kepala-scope";

function isLinkedPegawaiEligible(
  pegawaiId: string | null,
  pegawai: { status: StatusPegawai; deletedAt: Date | null } | null
): boolean {
  if (pegawaiId === null) return true;
  if (!pegawai || pegawai.deletedAt !== null) return false;
  return SESSION_ELIGIBLE_PEGAWAI_STATUSES.has(pegawai.status);
}

/** Sesi dengan peran dan tautan terkini dari DB, atau `null` bila akun atau pegawainya tidak lagi layak. */
export async function refreshSessionUser(session: Session): Promise<Session | null> {
  // Lazy import keeps pure authorization helpers usable in tests without a DB URL.
  const { prisma } = await import("@/infrastructure/database/prisma/client");
  const currentUser = await prisma.user.findFirst({
    where: { id: session.user.id, isActive: true, deletedAt: null },
    select: {
      activeRole: true,
      pegawaiId: true,
      pegawai: { select: { status: true, deletedAt: true } },
    },
  });
  if (!currentUser) return null;
  if (!isLinkedPegawaiEligible(currentUser.pegawaiId, currentUser.pegawai)) {
    return null;
  }
  return {
    ...session,
    user: {
      ...session.user,
      role: currentUser.activeRole,
      pegawaiId: currentUser.pegawaiId,
    },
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

export async function requirePageSession(): Promise<Session> {
  const rawSession = await auth();
  if (!rawSession) redirect("/login");
  const session = await refreshSessionUser(rawSession);
  if (!session) redirect("/login");
  return session;
}

export async function requirePageRole(roles: AppRole[]): Promise<Session> {
  const session = await requirePageSession();
  if (!roles.includes(session.user.role)) redirect("/dashboard");
  return session;
}

/**
 * Sesi plus scope KEPALA yang sudah ditafsirkan satu kali di gerbang.
 * `scope: null` = tanpa batas (non-KEPALA); `string[]` = subtree yang
 * dipimpin; `[]` = scope sah yang kosong — cek dengan `scopeKepalaKosong`,
 * jangan menafsirkan tri-state ini ulang di caller.
 */
export interface ScopedSession {
  session: Session;
  scope: string[] | null;
}

/** Varian gate `[KEPALA]`-saja: role gate menjamin scope non-null. */
export interface ScopedSessionKepala extends ScopedSession {
  scope: string[];
}

/**
 * Interpretasi tri-state scope untuk sesi apa pun (tanpa role gate). Untuk
 * halaman dengan guard khusus yang tidak bisa memakai `requireScopedPage`
 * (mis. /dashboard dengan routing PEGAWAI → /saya).
 */
export async function scopeUntukSession(session: Session): Promise<string[] | null> {
  if (session.user.role !== AppRole.KEPALA) return null;
  // Lazy import keeps pure authorization helpers usable in tests without a DB URL.
  const { prisma } = await import("@/infrastructure/database/prisma/client");
  return resolveKepalaUnitScope(prisma, session.user.pegawaiId);
}

export async function requireScoped(
  roles: AppRole[]
): Promise<ScopedSession> {
  const session = await requireRole(roles);
  return { session, scope: await scopeUntukSession(session) };
}

export async function requireScopedPage(
  roles: [(typeof AppRole)["KEPALA"]]
): Promise<ScopedSessionKepala>;
export async function requireScopedPage(
  roles: AppRole[]
): Promise<ScopedSession>;
export async function requireScopedPage(
  roles: AppRole[]
): Promise<ScopedSession> {
  const session = await requirePageRole(roles);
  const scope = await scopeUntukSession(session);
  return { session, scope };
}

export function scopeKepalaKosong(scope: string[] | null): boolean {
  return scope !== null && scope.length === 0;
}
