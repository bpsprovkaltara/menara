import type { PrismaClient } from "@/generated/prisma/client";
import type { IRekomendasiKepalaRepository } from "@/core/repositories/IRekomendasiKepalaRepository";
import { AuthorizationError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { recordAuditLog } from "@/core/services/audit-log";

export interface DeleteRekomendasiKepalaInput {
  id: string;
  actorId?: string | null;
  /** Scope satker aktor. `null` = tanpa batas; `string[]` = dibatasi (KEPALA). */
  allowedUnitIds: string[] | null;
}

/**
 * A4: delete + audit dalam satu `$transaction`. Security boundary: KEPALA
 * hanya boleh menghapus rekomendasi pegawai di subtree yang dipimpinnya.
 */
export class DeleteRekomendasiKepala {
  constructor(
    private readonly repo: IRekomendasiKepalaRepository,
    private readonly prisma: PrismaClient
  ) {}

  async execute(
    input: DeleteRekomendasiKepalaInput
  ): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(
        new NotFoundError(`Rekomendasi "${input.id}" tidak ditemukan.`)
      );
    }

    if (input.allowedUnitIds !== null) {
      const pegawai = await this.prisma.pegawai.findUnique({
        where: { id: existing.pegawaiId },
        select: { unitKerjaId: true },
      });
      if (!pegawai || !input.allowedUnitIds.includes(pegawai.unitKerjaId)) {
        return err(
          new AuthorizationError(
            "Rekomendasi ini berada di luar unit kerja yang Anda pimpin."
          )
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.rekomendasiKepala.delete({ where: { id: input.id } });
      await recordAuditLog(tx, {
        entity: "rekomendasi_kepala",
        entityId: input.id,
        action: "DELETE",
        actorId: input.actorId ?? null,
        before: existing.toJSON(),
        after: null,
      });
    });

    return ok(undefined);
  }
}
