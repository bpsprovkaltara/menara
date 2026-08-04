import { IRencanaPenugasanRepository } from "@/core/repositories/IRencanaPenugasanRepository";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { StatusPegawai } from "@/generated/prisma/client";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface RealisasiRencanaPenugasanResult {
  /** null untuk rencana KELUAR — tidak ada PenugasanJabatan baru. */
  penugasanBaruId: string | null;
}

/**
 * Realisasi rencana penugasan jadi PenugasanJabatan nyata. Bercabang murni
 * dari null-ness `pegawaiId`/`formasiJabatanId` — konsisten dengan
 * `applyRencanaOverlay` — bukan dari `jenis`:
 *
 * - pegawaiId + formasiJabatanId terisi (promosi/mutasi): tutup penugasan
 *   lama, buat penugasan baru, pindah satker kalau beda.
 * - pegawaiId null (slot pegawai baru): ditolak — orangnya belum ada di
 *   sistem, tidak ada yang bisa direalisasikan otomatis.
 * - formasiJabatanId null (keluar): tutup penugasan lama saja, status
 *   pegawai tidak disentuh.
 *
 * Eksekusi tulis (transaksi, outbox) didelegasikan ke
 * `IRencanaPenugasanRepository.realisasi` — lihat implementasi Prisma.
 */
export class RealisasiRencanaPenugasan {
  constructor(
    private readonly repo: IRencanaPenugasanRepository,
    private readonly clock: () => Date = () => new Date()
  ) {}

  async execute(
    id: string
  ): Promise<Result<RealisasiRencanaPenugasanResult, DomainError>> {
    const rencana = await this.repo.findById(id);
    if (!rencana) {
      return err(
        new NotFoundError(`Rencana penugasan dengan id "${id}" tidak ditemukan`)
      );
    }

    if (rencana.realisasiPada !== null) {
      return err(new ConflictError("Rencana ini sudah direalisasikan."));
    }

    if (rencana.pegawaiId === null) {
      return err(
        new ValidationError(
          "Slot pegawai baru tidak bisa direalisasikan otomatis — buat pegawainya " +
            "lebih dulu lewat alur pegawai biasa, lalu hapus rencana ini."
        )
      );
    }

    const pegawai = await this.repo.findPegawaiSummary(rencana.pegawaiId);
    if (!pegawai || pegawai.deletedAt !== null) {
      return err(new NotFoundError("Pegawai tidak ditemukan atau sudah dihapus."));
    }
    if (pegawai.status !== StatusPegawai.AKTIF) {
      return err(new ValidationError("Pegawai harus berstatus aktif untuk direalisasikan."));
    }

    let satkerFormasi: string | null = null;
    if (rencana.formasiJabatanId) {
      const formasi = await this.repo.findFormasiSummary(rencana.formasiJabatanId);
      if (!formasi || formasi.deletedAt !== null) {
        return err(new NotFoundError("Formasi jabatan tidak ditemukan."));
      }
      satkerFormasi = formasi.satkerId;
    }

    // Fallback seragam untuk seluruh bentuk rencana (bukan hanya
    // promosi/mutasi) — CHECK bentuk-kolom mengizinkan tanggalEfektif null
    // di semua jenis, jadi satu aturan fallback lebih sederhana daripada
    // bercabang per jenis.
    const tanggalEfektif =
      rencana.tanggalEfektif ?? new Date(Date.UTC(rencana.tahun, 0, 1));

    const { penugasanBaruId } = await this.repo.realisasi({
      id: rencana.id,
      pegawaiId: rencana.pegawaiId,
      formasiJabatanId: rencana.formasiJabatanId,
      satkerFormasi,
      tanggalEfektif,
      realisasiPada: this.clock(),
    });

    return ok({ penugasanBaruId });
  }
}
