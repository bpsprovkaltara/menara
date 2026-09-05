import type { AuditAction, ModulPoin } from "@/generated/prisma/enums";

/**
 * Payload audit yang dihitung use case — `entity` dan `entityId` diisi
 * implementasi.
 */
export interface RekomendasiAuditInput {
  action: AuditAction;
  actorId: string | null;
  before: object | null;
  after: object | null;
}

/** Data upsert rekomendasi — `id` dihitung use case (id lama bila update). */
export interface RekomendasiUpsertData {
  id: string;
  pegawaiId: string;
  periode: string;
  modul: ModulPoin;
  pengusulId: string;
  catatan: string | null;
}

/**
 * Port penyimpanan rekomendasi kepala. Mutasi (upsert/delete) dan audit log
 * HARUS ditulis dalam satu transaksi — dijamin implementasi, bukan pemanggil.
 * Implementasi Prisma ada di infrastructure/database/repositories/.
 */
export interface IRekomendasiKepalaStore {
  /**
   * Unit kerja pegawai aktif (deletedAt null) — untuk scope check upsert:
   * pegawai target rekomendasi baru wajib masih aktif.
   */
  findUnitKerjaPegawaiAktif(
    pegawaiId: string
  ): Promise<{ unitKerjaId: string } | null>;

  /**
   * Unit kerja pegawai apa pun statusnya (termasuk soft-deleted) — untuk
   * scope check delete: rekomendasi historis pegawai yang sudah nonaktif
   * tetap bisa dihapus dalam scope.
   */
  findUnitKerjaPegawai(
    pegawaiId: string
  ): Promise<{ unitKerjaId: string } | null>;

  /** Upsert (unique pegawaiId+periode+modul) + audit dalam satu transaksi. */
  upsertDenganAudit(
    data: RekomendasiUpsertData,
    audit: RekomendasiAuditInput
  ): Promise<void>;

  /** Delete + audit dalam satu transaksi. */
  deleteDenganAudit(id: string, audit: RekomendasiAuditInput): Promise<void>;
}
