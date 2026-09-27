/**
 * Modul: Use case: UbahJabatanPenugasanAnggota
 * Tanggung jawab: Mengganti jabatan penugasan anggota dengan menutup baris
 * lama di tanggalEfektif-1 hari lalu membuka baris baru di tim dan satker
 * yang sama; sumber diwarisi. Slot baru wajib ∈ M2M tim. Tutup + buka +
 * dua audit dalam satu transaksi — dijamin port IKeanggotaanTimStore.
 */

import type { IKeanggotaanTimStore } from "@/core/repositories/IKeanggotaanTimStore";
import type { IKeanggotaanTimRepository } from "@/core/repositories/IKeanggotaanTimRepository";
import type { KeanggotaanTim } from "@/core/entities/KeanggotaanTim";
import {
  ConflictError,
  DomainError,
  NotFoundError,
  ValidationError,
} from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { mapKeanggotaanToEntity, tambahHari } from "./keanggotaan-helpers";
import { nilaiKelayakanKetuaTim } from "@/core/services/kelayakan-ketua-tim";

export interface UbahJabatanPenugasanAnggotaInput {
  keanggotaanId: string;
  jabatanPenugasanId: string;
  tanggalEfektif: Date;
  actorId?: string | null;
  /** Konsistensi path vs data: bila diisi dan baris bukan milik tim itu → NotFoundError. */
  timKerjaId?: string;
}

export class UbahJabatanPenugasanAnggota {
  constructor(
    private readonly store: IKeanggotaanTimStore,
    private readonly keanggotaanRepo: IKeanggotaanTimRepository,
  ) {}

  async execute(
    input: UbahJabatanPenugasanAnggotaInput
  ): Promise<Result<KeanggotaanTim, DomainError>> {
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
    if (input.tanggalEfektif <= baris.tglMulai) {
      return err(
        new ValidationError(
          "Tanggal efektif harus setelah tanggal mulai keanggotaan"
        )
      );
    }

    const tim = await this.store.findTimUntukKeanggotaan(baris.timKerjaId);
    if (!tim) return err(new NotFoundError("Tim tidak ditemukan"));

    const slot = tim.slot.find(
      (item) => item.jabatanPenugasanId === input.jabatanPenugasanId,
    );
    if (!slot) {
      return err(new ValidationError("Jabatan penugasan bukan slot tim ini"));
    }

    if (tim.jabatanKetuaId !== null && slot.kode === "KETUA") {
      const pegawai = await this.store.findPegawaiRingkas(baris.pegawaiId);
      if (!pegawai) return err(new NotFoundError("Pegawai tidak ditemukan"));

      const ketuaAktifLain = await this.keanggotaanRepo.findKetuaAktifPada(
        baris.timKerjaId,
        baris.unitKerjaId,
        baris.pegawaiId,
        input.tanggalEfektif,
      );
      const alasan = nilaiKelayakanKetuaTim(
        tim,
        { unitKerjaId: baris.unitKerjaId, peranKetua: true },
        pegawai,
        ketuaAktifLain !== null,
      );
      if (alasan.length > 0) {
        const namaJabatan =
          tim.jabatanKetuaNama ?? "jabatan ketua yang ditetapkan di katalog";
        return err(
          new ConflictError(
            `Ketua tim organik harus pegawai aktif dari satker yang sama, menjabat ${namaJabatan}, dan belum ada ketua aktif lain`,
          ),
        );
      }
    }

    const tglTutup = tambahHari(input.tanggalEfektif, -1);
    try {
      const created = await this.store.gantiJabatanDenganAudit(
        baris.id,
        {
          tglTutup,
          barisBaru: {
            timKerjaId: baris.timKerjaId,
            unitKerjaId: baris.unitKerjaId,
            pegawaiId: baris.pegawaiId,
            jabatanPenugasanId: input.jabatanPenugasanId,
            sumber: baris.sumber,
            tglMulai: input.tanggalEfektif,
          },
        },
        {
          actorId: input.actorId ?? null,
          tutup: {
            before: {
              tglSelesai: null,
              jabatanPenugasanId: baris.jabatanPenugasanId,
            },
            after: { tglSelesai: tglTutup },
            catatan: "Jabatan penugasan anggota diubah — baris lama ditutup",
          },
          buka: {
            after: {
              timKerjaId: baris.timKerjaId,
              unitKerjaId: baris.unitKerjaId,
              pegawaiId: baris.pegawaiId,
              jabatanPenugasanId: input.jabatanPenugasanId,
              tglMulai: input.tanggalEfektif,
            },
            catatan: "Baris baru jabatan penugasan anggota",
          },
        }
      );
      return ok(mapKeanggotaanToEntity(created));
    } catch (error) {
      if (error instanceof DomainError) return err(error);
      throw error;
    }
  }
}
