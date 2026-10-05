import type {
  AuditAction,
  JenisSatker,
  StatusPegawai,
} from "@/generated/prisma/enums";

export type SumberKeanggotaan = "MANUAL" | "PENGAJUAN" | "KIPAPP";

/** Definisi tim non-deleted untuk validasi keanggotaan — slot M2M. */
export interface TimUntukKeanggotaanRow {
  id: string;
  jabatanKetuaId: string | null;
  jabatanKetuaNama: string | null;
  berlakuPadaJenisSatker: JenisSatker[];
  slot: Array<{ jabatanPenugasanId: string; kode: string }>;
}

/** Baris keanggotaan utuh — input `mapKeanggotaanToEntity`. */
export interface KeanggotaanBarisRow {
  id: string;
  timKerjaId: string;
  unitKerjaId: string;
  pegawaiId: string;
  jabatanPenugasanId: string;
  sumber: SumberKeanggotaan;
  tglMulai: Date;
  tglSelesai: Date | null;
  keterangan: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Payload audit yang dihitung use case — `entityId` diisi implementasi. */
export interface KeanggotaanAuditInput {
  action: AuditAction;
  actorId: string | null;
  before: object | null;
  after: object | null;
  catatan?: string | null;
}

/** Data create keanggotaan. */
export interface KeanggotaanCreateData {
  timKerjaId: string;
  unitKerjaId: string;
  pegawaiId: string;
  jabatanPenugasanId: string;
  sumber: SumberKeanggotaan;
  tglMulai: Date;
  keterangan: string | null;
}

/** Data ganti jabatan: tutup baris lama di `tglTutup`, buka baris baru. */
export interface GantiJabatanData {
  tglTutup: Date;
  barisBaru: Omit<KeanggotaanCreateData, "keterangan">;
}

/**
 * Port penyimpanan keanggotaan tim. Mutasi (create/tutup/ganti jabatan) dan
 * audit log HARUS ditulis dalam satu transaksi — dijamin implementasi,
 * bukan pemanggil. Implementasi Prisma ada di
 * infrastructure/database/repositories/.
 */
export interface IKeanggotaanTimStore {
  // ── Validasi (read)
  findTimUntukKeanggotaan(
    timKerjaId: string
  ): Promise<TimUntukKeanggotaanRow | null>;
  findPegawaiRingkas(
    pegawaiId: string
  ): Promise<{
    id: string;
    unitKerjaId: string;
    status: StatusPegawai;
    jabatanId: string | null;
  } | null>;
  findUnitSatker(
    unitKerjaId: string
  ): Promise<{ id: string; jenisSatker: JenisSatker | null } | null>;
  findKeanggotaanAktif(
    timKerjaId: string,
    unitKerjaId: string,
    pegawaiId: string
  ): Promise<{ id: string } | null>;
  findBaris(keanggotaanId: string): Promise<KeanggotaanBarisRow | null>;

  // ── Mutasi + audit (satu transaksi)
  createDenganAudit(
    data: KeanggotaanCreateData,
    audit: KeanggotaanAuditInput
  ): Promise<KeanggotaanBarisRow>;
  tutupDenganAudit(
    keanggotaanId: string,
    data: { tglSelesai: Date; keterangan?: string | null },
    audit: KeanggotaanAuditInput
  ): Promise<void>;
  gantiJabatanDenganAudit(
    barisLamaId: string,
    data: GantiJabatanData,
    audit: {
      actorId: string | null;
      /** Audit UPDATE baris lama. */
      tutup: { before: object | null; after: object | null; catatan: string | null };
      /** Audit CREATE baris baru. */
      buka: { after: object | null; catatan: string | null };
    }
  ): Promise<KeanggotaanBarisRow>;
}
