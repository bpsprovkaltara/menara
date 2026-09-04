import { IAkBulananRepository } from "@/core/repositories/IAkBulananRepository";
import type { IAkBulananStore } from "@/core/repositories/IAkBulananStore";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

/**
 * A4: delete + audit log ditulis dalam satu transaksi — dijamin port
 * `IAkBulananStore.deleteDenganAudit`, bukan use case.
 */
export class DeleteAkBulanan {
  constructor(
    private readonly repo: IAkBulananRepository,
    private readonly store: IAkBulananStore
  ) {}

  async execute(
    id: string,
    actorId?: string | null
  ): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(
        new NotFoundError(`AK bulanan dengan id "${id}" tidak ditemukan`)
      );
    }
    await this.store.deleteDenganAudit(id, {
      actorId: actorId ?? null,
      before: {
        pegawaiId: existing.pegawaiId,
        tahun: existing.tahun,
        bulan: existing.bulan,
        akFinal: existing.akFinal,
        sumberAk: existing.sumberAk,
      },
    });
    return ok(undefined);
  }
}
