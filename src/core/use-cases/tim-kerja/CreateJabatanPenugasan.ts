import {
  IJabatanPenugasanRepository,
  CreateJabatanPenugasanDTO,
} from "@/core/repositories/IJabatanPenugasanRepository";
import { JabatanPenugasan } from "@/core/entities/JabatanPenugasan";
import { ConflictError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface CreateJabatanPenugasanInput {
  kode: string;
  nama: string;
  deskripsi?: string | null;
  sortOrder?: number;
}

export class CreateJabatanPenugasan {
  constructor(private readonly repo: IJabatanPenugasanRepository) {}

  async execute(
    input: CreateJabatanPenugasanInput,
  ): Promise<Result<JabatanPenugasan, DomainError>> {
    // Pre-check check-then-create; race ditutup partial index
    // `jabatan_penugasan_kode_key` yang dipetakan adapter ke ConflictError
    // via withPrismaErrorMapping.
    const existing = await this.repo.findByKode(input.kode);
    if (existing) {
      return err(
        new ConflictError(`Jabatan penugasan dengan kode "${input.kode}" sudah ada`),
      );
    }

    const dto: CreateJabatanPenugasanDTO = {
      kode: input.kode,
      nama: input.nama,
      deskripsi: input.deskripsi ?? null,
      sortOrder: input.sortOrder ?? 65535,
    };

    return ok(await this.repo.create(dto));
  }
}
