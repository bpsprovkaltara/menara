import {
  ITimKerjaRepository,
  UpdateTimKerjaDTO,
} from "@/core/repositories/ITimKerjaRepository";
import { TimKerja } from "@/core/entities/TimKerja";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface UpdateTimKerjaInput {
  id: string;
  nama?: string;
  deskripsi?: string | null;
}

/**
 * `unitKerjaId` dan `fungsiTimId` tidak dapat diubah — pindah satker berarti
 * tim baru (spec §5.3). Kontrak input sengaja tidak memuat keduanya; schema
 * Zod di boundary menolak field itu sebelum sampai ke sini.
 */
export class UpdateTimKerja {
  constructor(private readonly repo: ITimKerjaRepository) {}

  async execute(input: UpdateTimKerjaInput): Promise<Result<TimKerja, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(
        new NotFoundError(`Tim kerja dengan id "${input.id}" tidak ditemukan`),
      );
    }

    const dto: UpdateTimKerjaDTO = {};
    if (input.nama !== undefined) dto.nama = input.nama;
    if (input.deskripsi !== undefined) dto.deskripsi = input.deskripsi;

    return ok(await this.repo.update(input.id, dto));
  }
}
