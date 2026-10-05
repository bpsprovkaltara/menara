import { randomUUID } from "crypto";
import { IUnitKerjaRepository, CreateUnitKerjaDTO } from "@/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "@/core/entities/UnitKerja";
import { ConflictError } from "@/core/errors/domain-error";
import { ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { JenisSatker } from "@/generated/prisma/enums";

export interface CreateUnitKerjaInput {
  code: string;
  name: string;
  level: number;
  parentId?: string | null;
  sortOrder?: number;
  kodeBps: string;
  kodeOrg: string;
  jenisSatker: JenisSatker;
  wilayah: string;
  jabatanKepalaId: string;
  createdById?: string | null;
}

export class CreateUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(input: CreateUnitKerjaInput): Promise<Result<UnitKerja, DomainError>> {
    const existing = await this.repo.findByCode(input.code);
    if (existing) {
      return err(new ConflictError(`Unit kerja dengan kode "${input.code}" sudah ada`));
    }

    if (input.jenisSatker === "PROVINSI") {
      if (input.parentId != null || input.level !== 1) {
        return err(
          new ValidationError("Satker provinsi harus berada di level 1 tanpa induk"),
        );
      }
    } else {
      if (!input.parentId || input.level !== 2) {
        return err(
          new ValidationError(
            "Satker kabupaten/kota harus berada di level 2 dengan induk provinsi",
          ),
        );
      }
      const parent = await this.repo.findById(input.parentId);
      if (!parent || parent.jenisSatker !== "PROVINSI") {
        return err(
          new ValidationError("Induk satker kabupaten/kota harus satker provinsi"),
        );
      }
    }

    const jabatan = await this.repo.findJabatanUntukKepalaUnit(
      input.jabatanKepalaId,
    );
    if (!jabatan || !jabatan.aktif || !jabatan.pimpinanUnit) {
      return err(
        new ValidationError(
          "Jabatan kepala harus jabatan aktif yang ditandai pimpinan unit di katalog.",
        ),
      );
    }

    const dto: CreateUnitKerjaDTO = {
      id: randomUUID(),
      code: input.code,
      name: input.name,
      level: input.level,
      parentId: input.parentId ?? null,
      sortOrder: input.sortOrder ?? 65535,
      kodeBps: input.kodeBps,
      kodeOrg: input.kodeOrg,
      jenisSatker: input.jenisSatker,
      wilayah: input.wilayah,
      jabatanKepalaId: input.jabatanKepalaId,
      createdById: input.createdById ?? null,
    };

    return ok(await this.repo.create(dto));
  }
}
