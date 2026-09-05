/**
 * Modul: Use case: KeluarkanPegawaiDariTim
 * Tanggung jawab: Menutup baris keanggotaan (tglSelesai = tanggalEfektif,
 * TANPA membuka baris baru, bukan −1 hari). Spec §5.3: tanggalEfektif <
 * tglMulai → ValidationError; baris sudah tertutup → ConflictError. Audit
 * UPDATE di transaksi yang sama — dijamin port IKeanggotaanTimStore.
 */

import type { IKeanggotaanTimStore } from "@/core/repositories/IKeanggotaanTimStore";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface KeluarkanPegawaiDariTimInput {
  keanggotaanId: string;
  tanggalEfektif: Date;
  keterangan?: string | null;
  actorId?: string | null;
  /**
   * Konsistensi path vs data: bila diisi (dari param route `/tim-kerja/{id}/...`)
   * dan baris bukan milik tim itu → NotFoundError, supaya URL tidak bisa
   * menyasar keanggotaan tim lain.
   */
  timKerjaId?: string;
}

export class KeluarkanPegawaiDariTim {
  constructor(private readonly store: IKeanggotaanTimStore) {}

  async execute(
    input: KeluarkanPegawaiDariTimInput
  ): Promise<Result<void, DomainError>> {
    const baris = await this.store.findBaris(input.keanggotaanId);
    if (!baris) return err(new NotFoundError("Keanggotaan tidak ditemukan"));

    if (
      input.timKerjaId !== undefined &&
      baris.timKerjaId !== input.timKerjaId
    ) {
      return err(new NotFoundError("Keanggotaan tidak ditemukan"));
    }

    if (baris.tglSelesai !== null) {
      return err(new ConflictError("Keanggotaan sudah ditutup"));
    }
    if (input.tanggalEfektif < baris.tglMulai) {
      return err(
        new ValidationError(
          "Tanggal efektif tidak boleh sebelum tanggal mulai keanggotaan"
        )
      );
    }

    await this.store.tutupDenganAudit(
      input.keanggotaanId,
      { tglSelesai: input.tanggalEfektif, keterangan: input.keterangan },
      {
        action: "UPDATE",
        actorId: input.actorId ?? null,
        before: { tglSelesai: null },
        after: { tglSelesai: input.tanggalEfektif },
        catatan: "Anggota dikeluarkan dari tim",
      }
    );

    return ok(undefined);
  }
}
