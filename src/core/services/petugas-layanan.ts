export interface MasaPetugas {
  mulai: Date;
  /** Eksklusif: petugas kehilangan peran pada tanggal ini. `null` = tanpa batas. */
  selesai: Date | null;
}

/** Dua masa bertumpuk bila keduanya berbagi sedikitnya satu hari. */
export function masaBertumpuk(a: MasaPetugas, b: MasaPetugas): boolean {
  const aMulaiSebelumBSelesai = b.selesai === null || a.mulai < b.selesai;
  const bMulaiSebelumASelesai = a.selesai === null || b.mulai < a.selesai;
  return aMulaiSebelumBSelesai && bMulaiSebelumASelesai;
}
