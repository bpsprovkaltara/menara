import {
  IPenetapanPakRepository,
  UpdatePenetapanPakDTO,
} from "@/core/repositories/IPenetapanPakRepository";
import { PenetapanPak } from "@/core/entities/PenetapanPak";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class UpdatePenetapanPak {
  constructor(private readonly repo: IPenetapanPakRepository) {}

  async execute(
    id: string,
    data: UpdatePenetapanPakDTO
  ): Promise<Result<PenetapanPak, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Penetapan PAK dengan id "${id}" tidak ditemukan`));
    }
    if (existing.sumberData === "EXCEL_IMPORT") {
      return err(
        new ConflictError(
          "Anchor PAK hasil impor tidak dapat diubah. Gunakan alur koreksi impor yang diaudit."
        )
      );
    }
    return ok(await this.repo.update(id, data));
  }
}
