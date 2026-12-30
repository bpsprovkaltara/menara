import { AdminRole, AppRole, StatusPegawai } from "@/generated/prisma/client";

export { AppRole };

/** Status Pegawai yang boleh masuk dan mempertahankan sesi. */
export const SESSION_ELIGIBLE_PEGAWAI_STATUSES: ReadonlySet<StatusPegawai> = new Set([
  StatusPegawai.AKTIF,
  StatusPegawai.CUTI,
]);

const ROLE_PRIORITY: AppRole[] = [
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
  AppRole.KEPALA,
  AppRole.PEGAWAI,
];

export const WRITE_ROLES: AppRole[] = [AppRole.SUPER_ADMIN, AppRole.ADMIN];
export const HR_READ_ROLES: AppRole[] = [
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
];

export const DASHBOARD_ROLES: AppRole[] = [
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
  AppRole.KEPALA,
];

export const APP_ROLE_LABELS: Record<AppRole, string> = {
  [AppRole.SUPER_ADMIN]: "Superadmin",
  [AppRole.ADMIN]: "Admin",
  [AppRole.KEPALA]: "Kepala",
  [AppRole.PEGAWAI]: "Pegawai",
};

export function legacyAdminRoleToAppRole(role: AdminRole): AppRole {
  switch (role) {
    case AdminRole.SUPER_ADMIN:
      return AppRole.SUPER_ADMIN;
    case AdminRole.HR_ADMIN:
      return AppRole.ADMIN;
    case AdminRole.HR_VIEWER:
      return AppRole.KEPALA;
    case AdminRole.EMPLOYEE:
      return AppRole.PEGAWAI;
  }
}

export function normalizeOwnedRoles(
  roles: readonly AppRole[],
  hasPegawaiLink: boolean
): AppRole[] {
  const owned = new Set(roles);
  if (hasPegawaiLink) owned.add(AppRole.PEGAWAI);
  if (owned.size === 0) owned.add(AppRole.PEGAWAI);

  return ROLE_PRIORITY.filter((role) => owned.has(role));
}

export function defaultActiveRole(
  roles: readonly AppRole[],
  preferred: AppRole | null | undefined
): AppRole {
  const normalized = normalizeOwnedRoles(roles, false);
  if (preferred && normalized.includes(preferred)) return preferred;
  return normalized[0] ?? AppRole.PEGAWAI;
}

export function hasRole(roles: readonly AppRole[], role: AppRole): boolean {
  return roles.includes(role);
}

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && Object.values(AppRole).includes(value as AppRole);
}

export function canManageRole(actorRole: AppRole, targetRole: AppRole): boolean {
  if (actorRole === AppRole.SUPER_ADMIN) return true;
  if (actorRole !== AppRole.ADMIN) return false;
  return targetRole === AppRole.KEPALA || targetRole === AppRole.PEGAWAI;
}

export function roleHomePath(role: AppRole): string {
  return role === AppRole.PEGAWAI ? "/saya" : "/dashboard";
}

export function canWrite(role: AppRole): boolean {
  return WRITE_ROLES.includes(role);
}

export function canApproveUsulan(role: AppRole): boolean {
  return (
    role === AppRole.SUPER_ADMIN ||
    role === AppRole.ADMIN ||
    role === AppRole.KEPALA
  );
}
