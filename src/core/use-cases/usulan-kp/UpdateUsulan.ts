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

export class UpdateUsulan {
  constructor(private readonly repo: IUsulanKenaikanPangkatRepository) {}

  async execute(
    input: UpdateUsulanInput
  ): Promise<Result<UsulanKenaikanPangkat, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(new NotFoundError(`Usulan "${input.id}" tidak ditemukan.`));
    }

    const updated = await this.repo.update(input);
    return ok(updated);
  }
}
