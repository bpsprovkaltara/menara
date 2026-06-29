import type { PrismaClient } from "@/generated/prisma/client";
import type { IUsulanKenaikanPangkatRepository } from "@/core/repositories/IUsulanKenaikanPangkatRepository";
import type { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";
import type { StatusUsulan } from "@/generated/prisma/client";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";
import { validateGateSiapUsul } from "@/shared/lib/usulan-gate";

export interface UbahStatusUsulanInput {
  id: string;
  statusUsulan: StatusUsulan;
  catatanVerifikator?: string | null;
  updatedBy?: string | null;
}

export class UbahStatusUsulan {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: IUsulanKenaikanPangkatRepository
  ) {}

  async execute(
    input: UbahStatusUsulanInput
  ): Promise<Result<UsulanKenaikanPangkat, DomainError>> {
    const usulan = await this.repo.findById(input.id);
    if (!usulan) {
      return err(new NotFoundError(`Usulan "${input.id}" tidak ditemukan.`));
    }

    // Enforce gating for SIAP_USUL and DIUSULKAN
    if (input.statusUsulan === "SIAP_USUL" || input.statusUsulan === "DIUSULKAN") {
      const hasPenetapanPak =
        (await this.prisma.penetapanPak.count({ where: { pegawaiId: usulan.pegawaiId } })) > 0;

      const blocker = validateGateSiapUsul(
        {
          statusAk: usulan.statusAk,
          golonganAwalId: usulan.golonganAwalId,
          golonganTujuanId: usulan.golonganTujuanId,
          statusDokumen: usulan.statusDokumen,
          statusUjiKompetensi: usulan.statusUjiKompetensi,
          periodeId: usulan.periodeId,
        },
        hasPenetapanPak
      );

      if (blocker) {
        return err(new ConflictError(blocker));
      }
    }

    const updated = await this.repo.update({
      id: input.id,
      statusUsulan: input.statusUsulan,
      ...(input.catatanVerifikator !== undefined && {
        catatanVerifikator: input.catatanVerifikator,
      }),
      updatedBy: input.updatedBy ?? null,
    });

    return ok(updated);
  }
}
