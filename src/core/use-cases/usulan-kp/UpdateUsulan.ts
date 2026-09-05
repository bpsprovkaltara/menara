import type { IUsulanKpStore } from "@/core/repositories/IUsulanKpStore";
import type { IUsulanKenaikanPangkatRepository } from "@/core/repositories/IUsulanKenaikanPangkatRepository";
import type { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";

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

/** A4: update + audit digabung dalam satu transaksi oleh store. */
export class UpdateUsulan {
  constructor(
    private readonly repo: IUsulanKenaikanPangkatRepository,
    private readonly store: IUsulanKpStore
  ) {}

  async execute(
    input: UpdateUsulanInput
  ): Promise<Result<UsulanKenaikanPangkat, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(new NotFoundError(`Usulan "${input.id}" tidak ditemukan.`));
    }

    const before = existing.toJSON();
    const { id, ...patch } = input;

    await this.store.updateDenganAudit(id, patch, {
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

    // Re-fetch to get entity with all related fields (golongan, periode etc.)
    const updated = await this.repo.findById(input.id);
    return ok(updated!);
  }
}
