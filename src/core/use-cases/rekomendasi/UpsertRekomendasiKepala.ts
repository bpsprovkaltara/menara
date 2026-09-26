import { randomUUID } from "crypto";
import type { ModulPoin } from "@/generated/prisma/enums";
import type { IRekomendasiKepalaRepository } from "@/core/repositories/IRekomendasiKepalaRepository";
import type { IRekomendasiKepalaStore } from "@/core/repositories/IRekomendasiKepalaStore";
import { RekomendasiKepala } from "@/core/entities/RekomendasiKepala";
import { AuthorizationError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface UpsertRekomendasiKepalaInput {
  pegawaiId: string;
  periode: string;
  modul: ModulPoin;
  /** Pegawai id pengusul — FK `rekomendasi_kepala.pengusul_id`. */
  pengusulId: string;
  /** User id aktor untuk audit log (berbeda dari `pengusulId`, yang FK ke Pegawai). */
  actorId?: string | null;
  catatan?: string | null;
  /** Scope satker pengusul. `null` = tanpa batas (SUPER_ADMIN); `string[]` = dibatasi (KEPALA). */
  allowedUnitIds: string[] | null;
}

/**
 * Rekomendasi ringan KEPALA untuk kandidat mutasi/tugas belajar.
 * Security boundary: pegawai target wajib berada di subtree yang dipimpin
 * pengusul — dicek di sini, bukan hanya difilter di UI.
 *
 * A4: upsert + audit dijamin satu transaksi oleh store.
 */
export class UpsertRekomendasiKepala {
  constructor(
    private readonly repo: IRekomendasiKepalaRepository,
    private readonly store: IRekomendasiKepalaStore
  ) {}

  async execute(
    input: UpsertRekomendasiKepalaInput
  ): Promise<Result<RekomendasiKepala, DomainError>> {
    const pegawai = await this.store.findUnitKerjaPegawaiAktif(
      input.pegawaiId
    );
    if (!pegawai) {
      return err(
        new NotFoundError(`Pegawai "${input.pegawaiId}" tidak ditemukan.`)
      );
    }

    if (
      input.allowedUnitIds !== null &&
      !input.allowedUnitIds.includes(pegawai.unitKerjaId)
    ) {
      return err(
        new AuthorizationError(
          "Pegawai ini berada di luar unit kerja yang Anda pimpin."
        )
      );
    }

    const before = await this.repo.findOne(
      input.pegawaiId,
      input.periode,
      input.modul,
      input.pengusulId
    );

    const id = before?.id ?? randomUUID();
    const catatan = input.catatan ?? null;
    await this.store.upsertDenganAudit(
      {
        id,
        pegawaiId: input.pegawaiId,
        periode: input.periode,
        modul: input.modul,
        pengusulId: input.pengusulId,
        catatan,
      },
      {
        action: before ? "UPDATE" : "CREATE",
        actorId: input.actorId ?? input.pengusulId,
        before: before ? before.toJSON() : null,
        after: {
          pegawaiId: input.pegawaiId,
          periode: input.periode,
          modul: input.modul,
          catatan,
        },
      }
    );

    const saved = await this.repo.findById(id);
    return ok(saved!);
  }
}
