import type { AuditAction, JenisJabatan, JenisSatker } from "@/generated/prisma/enums";

// ── AktivitasTerakhir ───────────────────────────────────────────────────────

/** Baris AuditLog untuk entitas dashboard (ak_bulanan / usulan_kp). */
export interface AktivitasAuditRow {
  entity: string;
  entityId: string;
  action: AuditAction;
  occurredAt: Date;
}

/** Nama pegawai pemilik entitas (AkBulanan / UsulanKenaikanPangkat). */
export interface EntityNamaRow {
  id: string;
  namaPegawai: string;
}

// ── AgendaKepegawaian ───────────────────────────────────────────────────────

/** Baris pegawai aktif untuk kalkulasi agenda pensiun. */
export interface AgendaPegawaiRow {
  namaLengkap: string;
  tanggalLahir: Date | null;
  jenisJabatan: JenisJabatan;
  jenjangJabatan: { nama: string } | null;
  unitKerja: { name: string };
}

/** Periode kenaikan pangkat aktif berikut jumlah usulannya dalam scope. */
export interface PeriodeKpMendatangRow {
  nama: string;
  tanggalEfektif: Date;
  jumlahUsulan: number;
}

// ── RingkasanStatistikSDM ───────────────────────────────────────────────────

export interface SatkerRow {
  id: string;
  name: string;
  kodeBps: string | null;
  jenisSatker: JenisSatker | null;
}

/** Baris pegawai (field minimal) untuk agregasi SDM in-memory. */
export interface PegawaiAgregatRow {
  unitKerjaId: string;
  jenisKelamin: string | null;
  statusKepegawaian: string | null;
  jenisJabatan: JenisJabatan;
  golongan: string;
  tanggalLahir: Date | null;
  jabatan: string;
  jenjangJabatan: { nama: string } | null;
}

/**
 * Port pembacaan data dashboard untuk AktivitasTerakhir,
 * AgendaKepegawaian, NotifikasiRingkasan, dan RingkasanStatistikSDM.
 * Semua metode read-only. `unitKerjaIds` undefined = tanpa pembatasan
 * (ADMIN/SUPERADMIN). Implementasi Prisma ada di
 * infrastructure/database/repositories/.
 */
export interface IDashboardQuery {
  // ── AktivitasTerakhir
  listAktivitasAudit(take: number): Promise<AktivitasAuditRow[]>;
  listNamaPegawaiAkBulanan(akBulananIds: string[]): Promise<EntityNamaRow[]>;
  listNamaPegawaiUsulan(usulanIds: string[]): Promise<EntityNamaRow[]>;

  // ── AgendaKepegawaian
  listNamaPegawaiByIds(
    ids: string[],
    unitKerjaIds?: string[]
  ): Promise<Array<{ namaLengkap: string }>>;
  listPegawaiAktifPensiun(
    unitKerjaIds?: string[]
  ): Promise<AgendaPegawaiRow[]>;
  listPeriodeKpMendatang(
    rentang: { dari: Date; sampai: Date },
    unitKerjaIds?: string[]
  ): Promise<PeriodeKpMendatangRow[]>;
  countUsulanSiapVerifikasi(unitKerjaIds?: string[]): Promise<number>;

  // ── NotifikasiRingkasan
  countPeriodeKpAktif(): Promise<number>;

  // ── RingkasanStatistikSDM
  listSatker(unitKerjaIds?: string[]): Promise<SatkerRow[]>;
  /** Pegawai yang masih bekerja (AKTIF/CUTI); pensiun, pindah, dan nonaktif tidak ikut. */
  listPegawaiAgregat(unitKerjaIds?: string[]): Promise<PegawaiAgregatRow[]>;
}
