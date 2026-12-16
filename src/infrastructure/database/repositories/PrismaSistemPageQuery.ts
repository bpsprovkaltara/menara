/**
 * Modul: PrismaSistemPageQuery
 * Tanggung jawab: Query read-only halaman sistem (log audit & kelola
 * pengguna) — klon perilaku query asli di page sebelum migrasi arsitektur.
 */

import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  AuditLogFilter,
  AuditLogRow,
  ISistemPageQuery,
  PenggunaFilter,
  PenggunaRow,
} from "@/core/repositories/ISistemPageQuery";

export class PrismaSistemPageQuery implements ISistemPageQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async findAuditLogPage(filter: AuditLogFilter) {
    const where: Prisma.AuditLogWhereInput = {
      ...(filter.entity && { entity: filter.entity }),
      ...(filter.action && {
        action: filter.action as Prisma.AuditLogWhereInput["action"],
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { occurredAt: "desc" },
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return {
      rows: rows.map<AuditLogRow>((r) => ({
        id: r.id,
        entity: r.entity,
        action: r.action,
        actorId: r.actorId,
        catatan: r.catatan,
        occurredAt: r.occurredAt,
      })),
      total,
    };
  }

  async findUserNamesByIds(ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    return new Map(users.map((u) => [u.id, u.name]));
  }

  async listPengguna(filter?: PenggunaFilter): Promise<PenggunaRow[]> {
    const q = filter?.q?.trim();
    const users = await this.prisma.user.findMany({
      where: {
        deletedAt: null,
        ...(filter?.isActive !== undefined ? { isActive: filter.isActive } : {}),
        ...(filter?.role ? { roles: { some: { role: filter.role } } } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: { roles: { select: { role: true } } },
    });
    return users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      isActive: u.isActive,
      roles: u.roles.map((r) => r.role),
      pegawaiId: u.pegawaiId,
    }));
  }
}
