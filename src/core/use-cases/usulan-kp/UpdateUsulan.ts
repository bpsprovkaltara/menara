import type { PrismaClient } from "@/generated/prisma/client";
import type { IUsulanKenaikanPangkatRepository } from "@/core/repositories/IUsulanKenaikanPangkatRepository";
import type { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";
import { recordAuditLog } from "@/core/services/audit-log";

export interface UpdateUsulanInput {
  id: string;
  periodeId?: string | null;
  golonganAwalId?: string | null;
  golonganTujuanId?: string | null;
  akSaatUsul?: number;
  statusAk?: boolean;
  statusDokumen?: "BELUM_LENGKAP" | "LENGKAP";
  statusUjiKompetensi?: "TIDAK_PERLU" | "PERLU" | "LULUS";
  catatanVerifikator?: string | null;
  updatedBy?: string | null;
}

/**
 * A4: prisma ditambahkan untuk menggabungkan update + audit dalam satu transaksi.
 * ponytail: inlines conditional update data (mirrors repo logic) to achieve atomicity.
 */
export class UpdateUsulan {
  constructor(
    private readonly repo: IUsulanKenaikanPangkatRepository,
    private readonly prisma: PrismaClient
  ) {}

  async execute(
    input: UpdateUsulanInput
  ): Promise<Result<UsulanKenaikanPangkat, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(new NotFoundError(`Usulan "${input.id}" tidak ditemukan.`));
    }

    const before = existing.toJSON();

    await this.prisma.$transaction(async (tx) => {
      await tx.usulanKenaikanPangkat.update({
        where: { id: input.id },
        data: {
          ...(input.periodeId !== undefined && { periodeId: input.periodeId }),
          ...(input.golonganAwalId !== undefined && { golonganAwalId: input.golonganAwalId }),
          ...(input.golonganTujuanId !== undefined && { golonganTujuanId: input.golonganTujuanId }),
          ...(input.akSaatUsul !== undefined && { akSaatUsul: input.akSaatUsul }),
          ...(input.statusAk !== undefined && { statusAk: input.statusAk }),
          ...(input.statusDokumen !== undefined && { statusDokumen: input.statusDokumen }),
          ...(input.statusUjiKompetensi !== undefined && { statusUjiKompetensi: input.statusUjiKompetensi }),
          ...(input.catatanVerifikator !== undefined && { catatanVerifikator: input.catatanVerifikator }),
          ...(input.updatedBy !== undefined && { updatedBy: input.updatedBy }),
        },
      });
      await recordAuditLog(tx, {
        entity: "usulan_kp",
        entityId: input.id,
        action: "UPDATE",
        actorId: input.updatedBy ?? null,
        before,
        after: {
          periodeId: input.periodeId,
          golonganAwalId: input.golonganAwalId,
          golonganTujuanId: input.golonganTujuanId,
          akSaatUsul: input.akSaatUsul,
          statusAk: input.statusAk,
          statusDokumen: input.statusDokumen,
          statusUjiKompetensi: input.statusUjiKompetensi,
          catatanVerifikator: input.catatanVerifikator,
        },
      });
    });

    // Re-fetch to get entity with all related fields (golongan, periode etc.)
    const updated = await this.repo.findById(input.id);
    return ok(updated!);
  }
}
