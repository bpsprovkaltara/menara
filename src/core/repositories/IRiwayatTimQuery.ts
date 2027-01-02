/**
 * Port baca riwayat tim satu pegawai dari salinan baca Kinara. Read-only:
 * tidak ada jalan tulis (satu-satunya penulis salinan adalah layanan sinkronisasi).
 */
export interface RiwayatTimBaris {
  id: string;
  timNama: string;
  /** Nama unit kerja Menara bila cocok, kalau tidak nama dari payload. */
  satker: string | null;
  periode: string | null;
  /** Rentang periode kinerja; `null` bila tim tanpa periode atau baris belum disinkronkan ulang. */
  periodeMulai: Date | null;
  periodeSelesai: Date | null;
  isKetua: boolean;
  tanggalMulai: Date;
  tanggalSelesai: Date | null;
  status: string;
  sumber: string;
  /** Hanya boleh sampai ke penampil yang lolos `BacaRiwayatTimPegawai`. */
  catatan: string | null;
}

export interface IRiwayatTimQuery {
  /** Baris yang tidak ditandai dihapus di sumber, terbaru dulu. */
  daftar(pegawaiId: string): Promise<RiwayatTimBaris[]>;
  /** Waktu sinkron berhasil terakhir; `null` bila belum pernah. */
  sinkronTerakhir(): Promise<Date | null>;
}
