/**
 * Mesin skoring kelayakan Mutasi & Tugas Belajar — fungsi murni, tanpa I/O.
 *
 * Nilai poin tidak ditanam di kode: ia dibaca dari tabel `parameter_poin`
 * (di-seed pada Fase 1) sehingga admin dapat menyesuaikannya. Angka itu
 * tabel kerja kantor, bukan isi Peraturan BPS Nomor 4 Tahun 2022.
 * Util ini hanya berisi logika pencariannya.
 */

export interface ParameterPoinLike {
  kriteria: string;
  label: string | null;
  nilaiMin: number | null;
  nilaiMax: number | null;
  poin: number;
}

/** Satu komponen rincian skor — dihitung, tidak disimpan. */
export interface KomponenSkor {
  kriteria: string;
  /** Nilai/label yang dipakai untuk mencari poin. */
  nilai: string;
  poin: number;
}

/**
 * Cari poin untuk kriteria berbasis label (mis. Pasangan, CA/CC, IST).
 * Label yang kosong atau tak cocok menghasilkan 0 poin.
 */
export function poinDariLabel(
  params: ParameterPoinLike[],
  kriteria: string,
  label: string | null
): KomponenSkor {
  if (!label) {
    return { kriteria, nilai: "Belum diisi", poin: 0 };
  }
  const cocok = params.find(
    (p) => p.kriteria === kriteria && p.label === label
  );
  return { kriteria, nilai: label, poin: cocok?.poin ?? 0 };
}

/**
 * Cari poin untuk kriteria berbasis rentang angka (mis. Masa Kerja dalam bulan).
 * Mencocokkan baris `parameter_poin` yang `nilaiMin ≤ angka ≤ nilaiMax`.
 */
export function poinDariRentang(
  params: ParameterPoinLike[],
  kriteria: string,
  angka: number | null
): KomponenSkor {
  if (angka === null) {
    return { kriteria, nilai: "Belum diketahui", poin: 0 };
  }
  const cocok = params.find(
    (p) =>
      p.kriteria === kriteria &&
      p.nilaiMin !== null &&
      p.nilaiMax !== null &&
      angka >= p.nilaiMin &&
      angka <= p.nilaiMax
  );
  return {
    kriteria,
    nilai: cocok?.label ?? `${angka}`,
    poin: cocok?.poin ?? 0,
  };
}

/** Jumlahkan poin seluruh komponen. */
export function totalPoin(komponen: KomponenSkor[]): number {
  return komponen.reduce((jumlah, k) => jumlah + k.poin, 0);
}
