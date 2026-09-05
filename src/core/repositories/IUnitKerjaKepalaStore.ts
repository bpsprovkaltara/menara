import type { AuditAction, StatusPegawai } from "@/generated/prisma/enums";

export interface UnitKerjaKepalaRow {
  id: string;
  kepalaId: string | null;
}

export interface PegawaiKepalaRow {
  id: string;
  namaLengkap: string;
  status: StatusPegawai;
}

export interface PenugasanKursiRow {
  pegawaiId: string;
  tglMulai: Date | null;
  tglSelesai: Date | null;
}

/** Payload audit dihitung use case — `entity`/`entityId` diisi implementasi. */
export interface UnitKerjaKepalaAuditInput {
  action: AuditAction;
  actorId: string | null;
  before: object | null;
  after: object | null;
  catatan?: string | null;
}

/**
 * Port penetapan kepala satker. Mutasi `kepalaId` dan audit log HARUS
 * ditulis dalam satu transaksi — dijamin implementasi.
 */
export interface IUnitKerjaKepalaStore {
  /** Unit kerja aktif (deletedAt null) beserta kepala saat ini. */
  findUnitKerjaAktif(
    unitKerjaId: string
  ): Promise<UnitKerjaKepalaRow | null>;

  /**
   * Formasi kursi kepala satker itu: formasi aktif yang jabatannya berflag
   * `kepalaSatker` di katalog, urut id pertama.
   */
  findKursiKepalaSatker(unitKerjaId: string): Promise<{ id: string } | null>;

  /**
   * Pegawai yang belum soft-deleted — status kepegawaian apa pun, pengecekan
   * status aktif adalah aturan use case.
   */
  findPegawai(pegawaiId: string): Promise<PegawaiKepalaRow | null>;

  /** Seluruh penugasan (historis + aktif) pada satu kursi formasi. */
  findPenugasanKursi(
    formasiJabatanId: string
  ): Promise<PenugasanKursiRow[]>;

  /** Menulis `kepalaId` baru + audit dalam satu transaksi. */
  tetapkanKepalaDenganAudit(
    unitKerjaId: string,
    kepalaId: string | null,
    audit: UnitKerjaKepalaAuditInput
  ): Promise<void>;
}
