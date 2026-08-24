import { IFungsiTimRepository, UpdateFungsiTimDTO } from "@/core/repositories/IFungsiTimRepository";
import { FungsiTim } from "@/core/entities/FungsiTim";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface UpdateFungsiTimInput {
  id: string;
  nama?: string;
  deskripsi?: string | null;
  sortOrder?: number;
}

/**
 * `kode` tidak dapat diubah: kode adalah identitas stabil fungsi tim yang
 * dirujuk tim kerja; mengubah kode berarti entitas baru, bukan mutasi
 * (kontrak spec §5.3 — schema Zod update pun tidak menyertakan `kode`).
 */
export class UpdateFungsiTim {
  constructor(private readonly repo: IFungsiTimRepository) {}

  async execute(input: UpdateFungsiTimInput): Promise<Result<FungsiTim, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(new NotFoundError(`Fungsi tim dengan id "${input.id}" tidak ditemukan`));
    }

    const dto: UpdateFungsiTimDTO = {};
    if (input.nama !== undefined) dto.nama = input.nama;
    if (input.deskripsi !== undefined) dto.deskripsi = input.deskripsi;
    if (input.sortOrder !== undefined) dto.sortOrder = input.sortOrder;

    return ok(await this.repo.update(input.id, dto));
  }
}
