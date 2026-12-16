import type { AppRole } from "@/generated/prisma/enums";

/** Baris log audit untuk halaman Log Audit (SUPER_ADMIN). */
export interface AuditLogRow {
  id: string;
  entity: string;
  action: string;
  actorId: string | null;
  catatan: string | null;
  occurredAt: Date;
}

export interface AuditLogFilter {
  entity?: string;
  action?: string;
  page: number;
  pageSize: number;
}

/** Baris manajemen pengguna untuk halaman Kelola Pengguna (SUPER_ADMIN). */
export interface PenggunaRow {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  roles: AppRole[];
  pegawaiId: string | null;
}

export interface PenggunaFilter {
  q?: string;
  role?: AppRole;
  isActive?: boolean;
}

/**
 * Port query read-only halaman sistem (log audit & kelola pengguna).
 * Implementasi Prisma ada di infrastructure/database/repositories/.
 */
export interface ISistemPageQuery {
  findAuditLogPage(
    filter: AuditLogFilter
  ): Promise<{ rows: AuditLogRow[]; total: number }>;
  /** Nama user untuk id tertentu — kolom Aktor di Log Audit. */
  findUserNamesByIds(ids: string[]): Promise<Map<string, string>>;
  /** User aktif (belum soft-delete) dengan daftar perannya. */
  listPengguna(filter?: PenggunaFilter): Promise<PenggunaRow[]>;
}
