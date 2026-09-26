import type { IRekomendasiKepalaRepository } from "@/core/repositories/IRekomendasiKepalaRepository";
import type { IRekomendasiKepalaStore } from "@/core/repositories/IRekomendasiKepalaStore";
import { AuthorizationError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface DeleteRekomendasiKepalaInput {
  id: string;
  actorId?: string | null;
  /** Scope satker aktor. `null` = tanpa batas; `string[]` = dibatasi (KEPALA). */
  allowedUnitIds: string[] | null;
  /**
   * Pegawai id aktor yang menghapus. `null` = SUPER_ADMIN, boleh menghapus
   * baris siapa pun dalam scope. `string` (KEPALA) hanya boleh menghapus
   * baris rekomendasi miliknya sendiri.
   */
  pengusulId: string | null;
}

/**
 * A4: delete + audit dijamin satu transaksi oleh store. Security boundary:
 * KEPALA hanya boleh menghapus rekomendasi pegawai di subtree yang
 * dipimpinnya.
 */
export class DeleteRekomendasiKepala {
  constructor(
    private readonly repo: IRekomendasiKepalaRepository,
    private readonly store: IRekomendasiKepalaStore
  ) {}

  async execute(
    input: DeleteRekomendasiKepalaInput
  ): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(
        new NotFoundError(`Rekomendasi "${input.id}" tidak ditemukan.`)
      );
    }

    if (input.allowedUnitIds !== null) {
      const pegawai = await this.store.findUnitKerjaPegawai(
        existing.pegawaiId
      );
      if (!pegawai || !input.allowedUnitIds.includes(pegawai.unitKerjaId)) {
        return err(
          new AuthorizationError(
            "Rekomendasi ini berada di luar unit kerja yang Anda pimpin."
          )
        );
      }
    }

    if (input.pengusulId !== null && existing.pengusulId !== input.pengusulId) {
      return err(
        new AuthorizationError("Anda hanya dapat menarik rekomendasi yang Anda berikan sendiri.")
      );
    }

    await this.store.deleteDenganAudit(input.id, {
      action: "DELETE",
      actorId: input.actorId ?? null,
      before: existing.toJSON(),
      after: null,
    });

    return ok(undefined);
  }
}
