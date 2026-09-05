import type {
  StatusKepegawaian,
  StatusPengisian,
} from "@/generated/prisma/enums";

export interface PegawaiAntreanRow {
  id: string;
  namaLengkap: string;
  nip: string;
  /** Teks jabatan sumber dari roster — bukan nama kanon katalog. */
  jabatan: string;
  jabatanId: string | null;
  statusKepegawaian: StatusKepegawaian | null;
  unitKerjaId: string;
  unitKerjaName: string;
}

export interface FormasiAntreanRow {
  id: string;
  satkerId: string;
  jabatanId: string;
}

export interface PenugasanAntreanRow {
  id: string;
  pegawaiId: string;
  formasiJabatanId: string;
  tglMulai: Date | null;
  tglSelesai: Date | null;
}

export interface SatkerPapanRow {
  id: string;
  name: string;
  kodeBps: string | null;
}

export interface PengisiPapanRow {
  penugasanId: string;
  pegawaiId: string;
  namaLengkap: string;
  statusPengisian: StatusPengisian;
  tglMulai: Date | null;
  tglSelesai: Date | null;
}

export interface KursiPapanRow {
  formasiJabatanId: string;
  jabatanId: string;
  jabatanNama: string;
  /** Kebutuhan tahun terkait; 0 bila belum ada entri kebutuhan. */
  kebutuhanTahun: number;
  /** Semua penugasan historis + aktif — pemfilteran masa berlaku di use case. */
  pengisi: PengisiPapanRow[];
}

export interface KandidatPapanRow {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  jabatanId: string | null;
}

/**
 * Port query read-only untuk papan penempatan dan antrean belum ditempatkan.
 * Implementasi Prisma ada di infrastructure/database/repositories/.
 */
export interface IPenugasanJabatanQuery {
  /** Pegawai aktif beserta profil ringkasnya; `satkerIds` kosong = semua satker. */
  findPegawaiAntrean(satkerIds?: string[]): Promise<PegawaiAntreanRow[]>;

  /** Formasi aktif (deletedAt null); `satkerIds` kosong = semua satker. */
  findFormasiAntrean(satkerIds?: string[]): Promise<FormasiAntreanRow[]>;

  /** Seluruh penugasan, termasuk historis — masa berlaku dinilai use case. */
  findPenugasanSemua(): Promise<PenugasanAntreanRow[]>;

  /** Satker aktif (deletedAt null) untuk header papan. */
  findSatkerPapan(satkerId: string): Promise<SatkerPapanRow | null>;

  /** Seluruh kursi satu satker untuk satu tahun, urut nama jabatan. */
  findKursiPapan(satkerId: string, tahun: number): Promise<KursiPapanRow[]>;

  /** Pegawai aktif satker itu yang belum punya penugasan aktif. */
  findKandidatPapan(satkerId: string): Promise<KandidatPapanRow[]>;
}
