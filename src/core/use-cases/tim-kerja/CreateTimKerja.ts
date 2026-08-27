import { ITimKerjaRepository } from "@/core/repositories/ITimKerjaRepository";
import { IFungsiTimRepository } from "@/core/repositories/IFungsiTimRepository";
import { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
import { TimKerja } from "@/core/entities/TimKerja";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface CreateTimKerjaInput {
  unitKerjaId: string;
  fungsiTimId: string;
  nama?: string;
  deskripsi?: string | null;
}

export class CreateTimKerja {
  constructor(
    private readonly timRepo: ITimKerjaRepository,
    private readonly fungsiRepo: IFungsiTimRepository,
    private readonly unitRepo: IUnitKerjaRepository,
  ) {}

  async execute(input: CreateTimKerjaInput): Promise<Result<TimKerja, DomainError>> {
    const unit = await this.unitRepo.findById(input.unitKerjaId);
    if (!unit || unit.deletedAt !== null) {
      return err(
        new NotFoundError(
          `Unit kerja dengan id "${input.unitKerjaId}" tidak ditemukan`,
        ),
      );
    }

    const fungsi = await this.fungsiRepo.findById(input.fungsiTimId);
    if (!fungsi || fungsi.deletedAt !== null) {
      return err(
        new NotFoundError(
          `Fungsi tim dengan id "${input.fungsiTimId}" tidak ditemukan`,
        ),
      );
    }

    // Pre-check check-then-create; race ditutup partial unique index
    // unit_kerja_id+fungsi_tim_id pada adapter Prisma (Task 9).
    const duplikat = await this.timRepo.findAll({
      unitKerjaId: input.unitKerjaId,
      fungsiTimId: input.fungsiTimId,
      take: 1,
    });
    if (duplikat.rows.length > 0) {
      return err(
        new ConflictError(
          "Kombinasi unit kerja dan fungsi tim sudah dipakai tim lain",
        ),
      );
    }

    // nama kosong/whitespace diturunkan dari fungsi + unit (spec §5.3).
    const trimmed = input.nama?.trim();
    const nama = trimmed ? trimmed : `${fungsi.nama} ${unit.name}`.trim();

    return ok(
      await this.timRepo.create({
        unitKerjaId: input.unitKerjaId,
        fungsiTimId: input.fungsiTimId,
        nama,
        deskripsi: input.deskripsi ?? null,
      }),
    );
  }
}
