import { IPenetapanPakRepository } from "@/core/repositories/IPenetapanPakRepository";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class DeletePenetapanPak {
  constructor(private readonly repo: IPenetapanPakRepository) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Penetapan PAK dengan id "${id}" tidak ditemukan`));
    }
    if (existing.sumberData === "EXCEL_IMPORT") {
      return err(
        new ConflictError(
          "Anchor PAK hasil impor tidak dapat dihapus. Gunakan alur koreksi impor yang diaudit."
        )
      );
    }
    await this.repo.delete(id);
    return ok(undefined);
  }
}
