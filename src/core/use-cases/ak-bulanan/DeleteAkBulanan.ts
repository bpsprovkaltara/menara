import type { PrismaClient } from "@/generated/prisma/client";
import { IAkBulananRepository } from "@/core/repositories/IAkBulananRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { recordAuditLog } from "@/core/services/audit-log";

/**
 * A4: prisma ditambahkan untuk menggabungkan delete + audit dalam satu transaksi.
 * ponytail: deviation dari pure-repo pattern; accepted per plan A4.
 */
export class DeleteAkBulanan {
  constructor(
    private readonly repo: IAkBulananRepository,
    private readonly prisma: PrismaClient
  ) {}

  async execute(
    id: string,
    actorId?: string | null
  ): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(
        new NotFoundError(`AK bulanan dengan id "${id}" tidak ditemukan`)
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.akBulanan.delete({ where: { id } });
      await recordAuditLog(tx, {
        entity: "ak_bulanan",
        entityId: id,
        action: "DELETE",
        actorId: actorId ?? null,
        before: {
          pegawaiId: existing.pegawaiId,
          tahun: existing.tahun,
          bulan: existing.bulan,
          akFinal: existing.akFinal,
          sumberAk: existing.sumberAk,
        },
        after: null,
      });
    });
    return ok(undefined);
  }
}
