import type { KriteriaAksesTiket } from "@/core/services/akses-tiket";
import type { JalurTiket } from "@/core/services/gerbang-layanan";
import type {
  BidangPetugas,
  PenerimaSuratTugas,
  SuratTugasDiubah,
  SuratTugasRow,
  SuratTugasTermuat,
} from "@/core/services/surat-tugas";
import type {
  JenisPermintaan,
  KategoriPerubahanData,
  LaciTiket,
  StatusTiket,
} from "@/core/services/tiket-transisi";

export interface TiketRow {
  id: string;
  laci: LaciTiket;
  jenisPermintaan: JenisPermintaan | null;
  kategoriPerubahanData: KategoriPerubahanData | null;
  asalTiketId: string | null;
  judul: string;
  pemilikPegawaiId: string;
  satkerId: string;
  jalur: JalurTiket;
  dikecualikanPegawaiIds: string[];
  status: StatusTiket;
  menungguPetugasSejak: Date | null;
  aktivitasPemilikTerakhir: Date;
  aktivitasPetugasTerakhir: Date | null;
  ditutupPada: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Metadata lampiran tanpa isi berkas (ADR 0015: query daftar/detail tidak memuat `isi`). */
export interface LampiranMeta {
  id: string;
  namaTampil: string;
  mimeType: string;
  ukuran: number;
}

/** Lampiran yang sudah lolos `validasiLampiran` dan sudah di-hash infrastruktur. */
export interface LampiranBaru {
  namaTampil: string;
  mimeType: string;
  ukuran: number;
  sha256: string;
  isi: Uint8Array<ArrayBuffer>;
}

export interface LampiranBerisi extends LampiranMeta {
  isi: Uint8Array<ArrayBuffer>;
}

export interface EntriRow {
  id: string;
  jenis: "PESAN" | "PERUBAHAN_STATUS";
  isi: string | null;
  statusLama: StatusTiket | null;
  statusBaru: StatusTiket | null;
  createdAt: Date;
  pengirim: { pegawaiId: string; nama: string };
  lampiran: LampiranMeta[];
}

export interface DaftarTiketItem
  extends Pick<
    TiketRow,
    | "id"
    | "laci"
    | "jenisPermintaan"
    | "judul"
    | "status"
    | "jalur"
    | "satkerId"
    | "pemilikPegawaiId"
    | "dikecualikanPegawaiIds"
    | "menungguPetugasSejak"
    | "createdAt"
    | "updatedAt"
  > {
  pemilikNama: string;
  satkerNama: string;
}

/** Tiket di ujung lain tautan asal/turunan, cukup untuk `bolehMelihatTiket` dan tampilan. */
export type TiketRingkasTautan = Pick<
  TiketRow,
  | "id"
  | "judul"
  | "laci"
  | "jenisPermintaan"
  | "status"
  | "pemilikPegawaiId"
  | "jalur"
  | "dikecualikanPegawaiIds"
  | "satkerId"
>;

/** Audit tanpa isi: tidak ada judul, uraian, atau catatan (spec §13). */
export interface AuditTiket {
  actorUserId: string;
  action: "CREATE" | "STATUS" | "UPDATE";
  before: object | null;
  after: object | null;
}

export type StempelWaktu = "now" | "coalesce-now" | null;

/** TERBUKA = status dalam `STATUS_AKTIF`; DITUTUP = status lainnya. */
export type KelompokTiket = "TERBUKA" | "DITUTUP";
export type ModeDaftarTiket = "SAYA" | "ANTREAN";

export interface BuatTiketData {
  laci: LaciTiket;
  jenisPermintaan?: JenisPermintaan | null;
  kategoriPerubahanData?: KategoriPerubahanData | null;
  asalTiketId?: string | null;
  /** Permintaan yang dibuka penjawab dari konsultasi (spec §7.4): pemilik diberi tahu. */
  aktivitasPetugasTerakhir?: "now";
  judul: string;
  uraian: string | null;
  pemilikPegawaiId: string;
  dibuatOlehPegawaiId: string;
  satkerId: string;
  jalur: JalurTiket;
  dikecualikanPegawaiIds: readonly string[];
  /** Dilampirkan pada entri PESAN pembuka. */
  lampiran: readonly LampiranBaru[];
  /** Hanya `jenisPermintaan` SURAT_TUGAS; ditulis dalam transaksi yang sama. */
  suratTugas?: SuratTugasRow;
  pada: Date;
  audit: AuditTiket;
}

export interface UbahSuratTugasData {
  tiketId: string;
  penulisPegawaiId: string;
  judul: string;
  data: SuratTugasDiubah;
  /** Teks entri PESAN penanda perubahan. */
  entri: string;
  pada: Date;
  audit: AuditTiket;
}

/** Sunting petugas (spec §8.2): isian pemohon ditambah sisi petugas; tanpa entri utas. */
export interface UbahSuratTugasPetugasData {
  tiketId: string;
  judul: string;
  data: SuratTugasDiubah;
  petugas: BidangPetugas;
  pada: Date;
  audit: AuditTiket;
}

/** Kunci (spec §8.3): baris pegawai dibaca ulang, penandatangan dibekukan. */
export interface KunciSuratTugasData {
  tiketId: string;
  penulisPegawaiId: string;
  /** Satu per baris penerima, urut `urutan`; mitra tidak berubah. */
  penerima: PenerimaSuratTugas[];
  /** Nomor dan tanggal surat yang dibaca use case: CAS menolak bila sunting petugas mengubahnya sejak itu. */
  nomorDibaca: string | null;
  tanggalSuratDibaca: string | null;
  penandatanganPegawaiId: string;
  penandatanganSebutan: BidangPetugas["penandatanganSebutan"];
  penandatanganNama: string;
  entri: string;
  pada: Date;
  audit: AuditTiket;
}

export interface BukaKunciSuratTugasData {
  tiketId: string;
  penulisPegawaiId: string;
  entri: string;
  pada: Date;
  audit: AuditTiket;
}

/** Unggah naskah final (spec surat tugas §8.5): pesan berlampiran, DIKABULKAN, dan entri status. */
export interface SelesaikanSuratTugasData {
  tiketId: string;
  penulisPegawaiId: string;
  /** Waktu kunci yang dibaca use case: CAS menolak bila naskah dibuka kunci (atau dikunci ulang) sejak itu. */
  siapTtdPadaDibaca: Date;
  entri: string;
  lampiran: LampiranBaru;
  pada: Date;
  audit: AuditTiket;
}

export interface TulisPadaTiketTerbuka {
  tiketId: string;
  penulisPegawaiId: string;
  /** PERUBAHAN_STATUS wajib membawa `statusLama`: CAS mensyaratkan status tepat itu. */
  entri:
    | { jenis: "PESAN"; isi: string | null }
    | { jenis: "PERUBAHAN_STATUS"; isi: string | null; statusLama: StatusTiket; statusBaru: StatusTiket };
  /** Hanya untuk entri PESAN. */
  lampiran?: readonly LampiranBaru[];
  set: {
    menungguPetugasSejak?: StempelWaktu;
    aktivitasPemilikTerakhir?: "now";
    aktivitasPetugasTerakhir?: "now";
    status?: StatusTiket;
    ditutupPada?: "now";
  };
  /** Tulisan petugas: catat niat kirim WhatsApp ke pemilik dalam transaksi yang sama. */
  beriTahuPemilik?: boolean;
  pada: Date;
  audit?: AuditTiket;
}

export interface ITiketStore {
  cariTiket(id: string): Promise<TiketRow | null>;
  /** ORDER BY urutan (sequence, diambil di bawah kunci CAS = urutan commit). */
  muatUtas(tiketId: string): Promise<EntriRow[]>;
  /**
   * `ANTREAN`: `menungguPetugasSejak ASC NULLS LAST, createdAt ASC`. `SAYA`: `updatedAt DESC`.
   * `kelompok`: TERBUKA = status dalam `STATUS_AKTIF`; DITUTUP = status lainnya.
   */
  daftarTiket(
    kriteria: KriteriaAksesTiket,
    mode: ModeDaftarTiket,
    filter: { kelompok: KelompokTiket; skip: number; take: number },
  ): Promise<{ rows: DaftarTiketItem[]; total: number }>;
  /** Tautan dua arah. Penyaringan `bolehMelihatTiket` dilakukan use case. */
  muatTautan(
    tiketId: string,
  ): Promise<{ asal: TiketRingkasTautan | null; turunan: TiketRingkasTautan[] }>;
  /** Satu transaksi: tiket + entri PESAN pertama + lampiran + bacaan pembuat + audit. */
  buatTiket(input: BuatTiketData): Promise<{ id: string }>;
  muatSuratTugas(tiketId: string): Promise<SuratTugasTermuat | null>;
  /**
   * Satu transaksi dengan CAS `status = 'TERBUKA'` tepat (bukan STATUS_AKTIF): data,
   * penerima diganti utuh, entri PESAN, bacaan, audit. `false` = sudah tidak TERBUKA.
   */
  ubahSuratTugas(input: UbahSuratTugasData): Promise<boolean>;
  /**
   * Tiga method berikut satu transaksi: CAS `status = 'DIPROSES'` pada tiket lebih dulu
   * (menserialkan sunting, kunci, buka kunci), lalu CAS pada `surat_tugas.siap_ttd_pada`
   * (kosong untuk sunting dan kunci, terisi untuk buka kunci). `false` = salah satu gagal;
   * tidak ada yang ditulis.
   */
  ubahSuratTugasPetugas(input: UbahSuratTugasPetugasData): Promise<boolean>;
  kunciSuratTugas(input: KunciSuratTugasData): Promise<boolean>;
  bukaKunciSuratTugas(input: BukaKunciSuratTugasData): Promise<boolean>;
  /**
   * Satu transaksi, urutan kunci sama dengan tiga method di atas: CAS `status = 'DIPROSES'`
   * (sekaligus menutup tiket), CAS `siap_ttd_pada` tepat nilai yang dibaca, entri PESAN
   * berlampiran, entri PERUBAHAN_STATUS, bacaan, audit. `false` = tidak ada yang ditulis.
   */
  selesaikanSuratTugas(input: SelesaikanSuratTugasData): Promise<boolean>;
  /**
   * Satu transaksi dengan CAS lebih dulu (spec §7.4): `WHERE id AND status = entri.statusLama`
   * untuk perubahan status, selain itu `status IN STATUS_AKTIF`.
   * Nol baris berubah: `null` dan tidak ada yang ditulis. Lampiran ikut transaksi yang sama.
   */
  tulisPadaTiketTerbuka(
    input: TulisPadaTiketTerbuka,
  ): Promise<{ entriId: string } | null>;
  /** Satu-satunya query yang memuat `isi` berkas. `null` bila lampiran bukan milik tiket itu. */
  ambilLampiran(tiketId: string, lampiranId: string): Promise<LampiranBerisi | null>;
  /** Upsert `tiket_bacaan`. */
  tandaiDibaca(tiketId: string, pegawaiId: string, pada: Date): Promise<void>;
  hitungPemberitahuan(
    kriteria: KriteriaAksesTiket,
  ): Promise<{ tanggapanUntukPemilik: number; menungguPenjawab: number }>;
}
