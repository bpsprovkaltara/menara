import type { AuditAction, SumberAk } from "@/generated/prisma/enums";

/** Baris AK bulanan hasil upsert — input `AkBulanan.reconstitute`. */
export interface AkBulananRow {
  id: string;
  pegawaiId: string;
  tahun: number;
  bulan: number;
  predikatSkpId: string | null;
  akManual: number | null;
  akFinal: number;
  sumberAk: SumberAk;
  catatan: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Payload audit yang dihitung use case — ditulis dalam transaksi yang sama. */
export interface AkBulananAuditInput {
  action: AuditAction;
  actorId: string | null;
  before: object | null;
  after: object | null;
}

/** Data upsert AK bulanan; `existingId` dipakai ulang saat create. */
export interface AkBulananUpsertData {
  pegawaiId: string;
  tahun: number;
  bulan: number;
  predikatSkpId: string | null;
  akManual: number | null;
  akFinal: number;
  sumberAk: SumberAk;
  catatan: string | null;
  createdBy: string | null;
  existingId: string | null;
}

/**
 * Port penyimpanan AK bulanan. Mutasi (upsert/delete) dan audit log HARUS
 * ditulis dalam satu transaksi — dijamin implementasi, bukan pemanggil.
 * Implementasi Prisma ada di infrastructure/database/repositories/.
 */
export interface IAkBulananStore {
  findPegawaiKoefisien(
    pegawaiId: string
  ): Promise<{ jenjangJabatan: { koefisienTahunan: number } | null } | null>;
  findPredikatPengali(
    predikatSkpId: string
  ): Promise<{ pengali: number } | null>;
  findAkBulananRingkas(
    pegawaiId: string,
    tahun: number,
    bulan: number
  ): Promise<{
    id: string;
    akFinal: number;
    sumberAk: SumberAk;
    akManual: number | null;
  } | null>;
  upsertDenganAudit(
    data: AkBulananUpsertData,
    audit: AkBulananAuditInput
  ): Promise<AkBulananRow>;
  deleteDenganAudit(
    id: string,
    audit: { actorId: string | null; before: object | null }
  ): Promise<void>;
}
