import { IFungsiTimRepository, CreateFungsiTimDTO } from "@/core/repositories/IFungsiTimRepository";
import { FungsiTim } from "@/core/entities/FungsiTim";
import { ConflictError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface CreateFungsiTimInput {
  kode: string;
  nama: string;
  deskripsi?: string | null;
  sortOrder?: number;
}

export class CreateFungsiTim {
  constructor(private readonly repo: IFungsiTimRepository) {}

  async execute(input: CreateFungsiTimInput): Promise<Result<FungsiTim, DomainError>> {
    // Pre-check check-then-create; race ditutup partial index `fungsi_tim_kode_key`
    // yang dipetakan adapter (Task 9) ke ConflictError via withPrismaErrorMapping.
    const existing = await this.repo.findByKode(input.kode);
    if (existing) {
      return err(new ConflictError(`Fungsi tim dengan kode "${input.kode}" sudah ada`));
    }

    const dto: CreateFungsiTimDTO = {
      kode: input.kode,
      nama: input.nama,
      deskripsi: input.deskripsi ?? null,
      sortOrder: input.sortOrder ?? 65535,
    };

    return ok(await this.repo.create(dto));
  }
}
