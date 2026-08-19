import { JenisRencana, StatusPegawai } from "@/generated/prisma/client";
import {
  RencanaPenugasan,
  RencanaPenugasanProps,
} from "@/core/entities/RencanaPenugasan";

export interface RencanaPenugasanFilter {
  tahun?: number;
  jenis?: JenisRencana;
  /**
   * Scope KEPALA (subtree unit). Aturan satu ujung: baris terlihat kalau
   * `formasiJabatan.satkerId` ATAU `pegawai.unitKerjaId` ada di dalamnya.
   * Array kosong harus menghasilkan hasil kosong eksplisit — jangan
   * diteruskan ke repository sebagai filter tanpa batas.
   */
  satkerIds?: string[];
  periodeId?: string;
  page?: number;
  limit?: number;
}

export interface CreateRencanaPenugasanDTO {
  id: string;
  tahun: number;
  jenis: JenisRencana;
  pegawaiId: string | null;
  formasiJabatanId: string | null;
  periodeId: string;
  tanggalEfektif: Date | null;
  jumlah: number;
  catatan: string | null;
  createdById: string | null;
}

export interface UpdateRencanaPenugasanDTO {
  tanggalEfektif?: Date | null;
  jumlah?: number;
  catatan?: string | null;
}

export interface RencanaPegawaiSummary {
  id: string;
  unitKerjaId: string;
  status: StatusPegawai;
  deletedAt: Date | null;
}

export interface RencanaFormasiSummary {
  id: string;
  satkerId: string;
  deletedAt: Date | null;
}

/**
 * Input untuk realisasi — sudah divalidasi & diresolusi oleh use case
 * (fallback tanggalEfektif, existensi pegawai/formasi) sebelum dilempar ke
 * repository. `pegawaiId` selalu terisi (slot pegawaiId null ditolak di use
 * case sebelum sampai sini); `formasiJabatanId`/`satkerFormasi` null hanya
 * untuk rencana KELUAR.
 */
export interface RealisasiRencanaPenugasanInput {
  id: string;
  pegawaiId: string;
  formasiJabatanId: string | null;
  satkerFormasi: string | null;
  tanggalEfektif: Date;
  realisasiPada: Date;
}

export interface RealisasiRencanaPenugasanOutput {
  /** null untuk rencana KELUAR — tidak ada PenugasanJabatan baru. */
  penugasanBaruId: string | null;
}

export interface IRencanaPenugasanRepository {
  findById(id: string): Promise<RencanaPenugasan | null>;
  findAll(
    filter: RencanaPenugasanFilter
  ): Promise<{ data: RencanaPenugasan[]; total: number }>;
  findPegawaiSummary(id: string): Promise<RencanaPegawaiSummary | null>;
  findFormasiSummary(id: string): Promise<RencanaFormasiSummary | null>;
  create(dto: CreateRencanaPenugasanDTO): Promise<RencanaPenugasan>;
  update(id: string, dto: UpdateRencanaPenugasanDTO): Promise<RencanaPenugasan>;
  delete(id: string): Promise<void>;
  /**
   * Realisasikan satu rencana: tutup penugasan aktif lama (bila ada), buat
   * PenugasanJabatan baru (promosi/mutasi) atau tidak (keluar), update
   * Pegawai.unitKerjaId + catat PegawaiChangeLog bila satker berubah, dan
   * tandai rencana `realisasiPada`/`realisasiPenugasanId` — semua dalam satu
   * transaksi Prisma (lihat implementasi Prisma untuk detail atomisitas).
   */
  realisasi(
    input: RealisasiRencanaPenugasanInput
  ): Promise<RealisasiRencanaPenugasanOutput>;
}

export type { RencanaPenugasanProps };
