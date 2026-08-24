/**
 * Mesin proyeksi Angka Kredit (PAK) — fungsi murni, tanpa I/O.
 *
 * Spreadsheet `Proyeksi PAK.xlsx` menyembunyikan rumus ini di dalam sel
 * (dan sheet `AK 2024` sudah rusak dengan `#REF!`). Di sini ia menjadi fungsi
 * yang dapat diuji; hanya data jangkar yang disimpan di DB (lihat ADR 0004).
 *
 *   AK 1 Tahun  = koefisien_tahunan × pengali
 *   AK 1 Bulan  = AK 1 Tahun / 12
 *   PAK bulan-n = nilai_pak_awal + (AK 1 Bulan × n)
 */

/** Nama bulan Indonesia, indeks 1–12 (indeks 0 tidak dipakai). */
export const NAMA_BULAN = [
  "",
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export interface ProyeksiBulanan {
  /** 1 = Januari … 12 = Desember. */
  bulan: number;
  /** Proyeksi nilai PAK kumulatif sampai akhir bulan tersebut. */
  nilaiPak: number;
  /** Nilai AK yang ditambahkan pada bulan tersebut, bila tersedia. */
  ak?: number;
  /** Asal nilai AK pada proyeksi hibrida. */
  sumber?: "AKTUAL" | "PROYEKSI_BAIK";
}

export interface HitungProyeksiInput {
  /** nilai_pak_lama + nilai_ak_integrasi dari penetapan PAK terakhir. */
  nilaiPakAwal: number;
  /** jenjang_jabatan.koefisien_tahunan. */
  koefisienTahunan: number;
  /** predikat_skp.pengali untuk tahun yang diproyeksikan. */
  pengali: number;
  /** golongan.batas_atas — ambang kenaikan pangkat; null bila tak diketahui. */
  batasAtas: number | null;
}

export interface HitungProyeksiOutput {
  akSatuTahun: number;
  akSatuBulan: number;
  /** 12 entri, satu per bulan. */
  proyeksi: ProyeksiBulanan[];
  /** Proyeksi PAK pada Desember. */
  pakAkhirTahun: number;
  /** Bulan pertama (1–12) saat PAK berjalan mencapai `batasAtas`; null bila tidak. */
  bulanKenaikanPangkat: number | null;
}

/** Bulatkan ke 4 desimal untuk meredam derau floating-point. */
function bulat(nilai: number): number {
  return Math.round(nilai * 1e4) / 1e4;
}

export function hitungProyeksiPak(
  input: HitungProyeksiInput
): HitungProyeksiOutput {
  const akSatuTahun = bulat(input.koefisienTahunan * input.pengali);
  const akSatuBulan = bulat(akSatuTahun / 12);

  const proyeksi: ProyeksiBulanan[] = [];
  let bulanKenaikanPangkat: number | null = null;

  for (let bulan = 1; bulan <= 12; bulan++) {
    const nilaiPak = bulat(input.nilaiPakAwal + akSatuBulan * bulan);
    proyeksi.push({ bulan, nilaiPak });
    if (
      bulanKenaikanPangkat === null &&
      input.batasAtas !== null &&
      nilaiPak >= input.batasAtas
    ) {
      bulanKenaikanPangkat = bulan;
    }
  }

  return {
    akSatuTahun,
    akSatuBulan,
    proyeksi,
    pakAkhirTahun: proyeksi[11].nilaiPak,
    bulanKenaikanPangkat,
  };
}

export interface HitungProyeksiBulananInput {
  /** nilai_pak_lama + nilai_ak_integrasi dari penetapan PAK terakhir. */
  nilaiPakAwal: number;
  /** 12 nilai AK final, indeks 0 = Januari … indeks 11 = Desember. */
  akBulanan: number[];
  /** golongan.batas_atas — ambang kenaikan pangkat; null bila tak diketahui. */
  batasAtas: number | null;
}

export interface HitungProyeksiBulananOutput {
  /** 12 entri PAK kumulatif, satu per bulan. */
  proyeksi: ProyeksiBulanan[];
  pakAkhirTahun: number;
  bulanKenaikanPangkat: number | null;
}

/**
 * Proyeksi kumulatif dari capaian AK per bulan (Mode 2 — aktual). Berbeda dari
 * `hitungProyeksiPak` yang menerapkan pengali rata; di sini tiap bulan boleh
 * punya AK berbeda. Mengakumulasi `akBulanan[i]` ke `nilaiPakAwal`.
 */
export function hitungProyeksiBulanan(
  input: HitungProyeksiBulananInput
): HitungProyeksiBulananOutput {
  const proyeksi: ProyeksiBulanan[] = [];
  let kumulatif = input.nilaiPakAwal;
  let bulanKenaikanPangkat: number | null = null;

  for (let i = 0; i < 12; i++) {
    kumulatif = bulat(kumulatif + (input.akBulanan[i] ?? 0));
    const bulan = i + 1;
    proyeksi.push({ bulan, nilaiPak: kumulatif });
    if (
      bulanKenaikanPangkat === null &&
      input.batasAtas !== null &&
      kumulatif >= input.batasAtas
    ) {
      bulanKenaikanPangkat = bulan;
    }
  }

  return {
    proyeksi,
    pakAkhirTahun: proyeksi[11].nilaiPak,
    bulanKenaikanPangkat,
  };
}

/**
 * Menentukan AK final + sumbernya untuk satu bulan. Prioritas: input manual
 * (sumber MANUAL) mengalahkan turunan predikat SKP (sumber SKP = koef/12 ×
 * pengali). Dipakai saat upsert `AkBulanan`.
 */
export function hitungAkFinal(input: {
  akManual: number | null | undefined;
  koefisienTahunan: number;
  pengali: number;
}): { akFinal: number; sumberAk: "MANUAL" | "SKP" } {
  if (input.akManual != null) {
    return { akFinal: bulat(input.akManual), sumberAk: "MANUAL" };
  }
  return {
    akFinal: bulat((input.koefisienTahunan / 12) * input.pengali),
    sumberAk: "SKP",
  };
}

// ─── Multi-tahun proyeksi (F2) ────────────────────────────────────────────────

export interface ProyeksiMultiBulan {
  tahun: number;
  /** 1 = Januari … 12 = Desember. */
  bulan: number;
  /** Nilai PAK kumulatif sampai akhir bulan tersebut. */
  nilaiPak: number;
}

export interface HitungProyeksiMultiTahunInput {
  /** Nilai PAK awal (dari PenetapanPak terakhir). */
  nilaiPakAwal: number;
  /** Batas atas untuk naik pangkat; null = tidak diketahui (iterasi sampai maxTahun). */
  batasAtas: number | null;
  /** Hentikan setelah ini banyak tahun meskipun batas belum tercapai. Default 12. */
  maxTahun?: number;
  /** Tahun pertama yang akan diproyeksikan. */
  tahunMulai: number;
  /** Bulan pertama (1–12) yang akan diproyeksikan. */
  bulanMulai: number;
  /**
   * Callback yang mengembalikan AK bulan tersebut. Dipanggil per iterasi;
   * boleh menggunakan aktual (AkBulanan) atau formula predikat—terserah pemanggil.
   */
  akPerBulan: (tahun: number, bulan: number) => number;
}

/** Empat jenis skenario proyeksi (sama dengan enum Prisma `JenisSkenario`). */
export type JenisSkenarioProyeksi =
  | "FIXED_PREDIKAT"
  | "CUSTOM_BULANAN"
  | "MANUAL_AK"
  | "AKTUAL_PLUS_PROYEKSI";

export interface BuildAkPerBulanInput {
  jenis: JenisSkenarioProyeksi;
  koefisienTahunan: number;
  /** pengali predikat asumsi (FIXED / fallback CUSTOM / future AKTUAL_PLUS_PROYEKSI). */
  pengaliAsumsi: number;
  /** key `${tahun}-${bulan}` → baris detail (CUSTOM_BULANAN / MANUAL_AK). */
  detailByKey?: Map<string, { predikatSkpId?: string | null; akManual?: number | null }>;
  /** predikatSkpId → pengali (CUSTOM_BULANAN). */
  pengaliById?: Map<string, number>;
  /** key `${tahun}-${bulan}` → akFinal aktual (AKTUAL_PLUS_PROYEKSI). */
  aktualByKey?: Map<string, number>;
}

/**
 * Membangun callback `akPerBulan` untuk `hitungProyeksiMultiTahun` sesuai jenis
 * skenario. Fungsi murni; dipakai bersama oleh use-case server dan simulasi
 * klien agar rumus AK per bulan punya satu sumber kebenaran.
 */
export function buildAkPerBulan(
  i: BuildAkPerBulanInput
): (tahun: number, bulan: number) => number {
  const akDasarBulan = i.koefisienTahunan / 12;
  return (tahun, bulan) => {
    const key = `${tahun}-${bulan}`;
    switch (i.jenis) {
      case "FIXED_PREDIKAT":
        return akDasarBulan * i.pengaliAsumsi;
      case "CUSTOM_BULANAN": {
        const d = i.detailByKey?.get(key);
        const pengali = d?.predikatSkpId
          ? (i.pengaliById?.get(d.predikatSkpId) ?? i.pengaliAsumsi)
          : i.pengaliAsumsi;
        return akDasarBulan * pengali;
      }
      case "MANUAL_AK":
        return i.detailByKey?.get(key)?.akManual ?? 0;
      case "AKTUAL_PLUS_PROYEKSI": {
        const aktual = i.aktualByKey?.get(key);
        return aktual !== undefined ? aktual : akDasarBulan * i.pengaliAsumsi;
      }
    }
  };
}

export interface HitungProyeksiMultiTahunOutput {
  /** Deret kumulatif bulanan dari (tahunMulai, bulanMulai) hingga naik/batas. */
  proyeksi: ProyeksiMultiBulan[];
  /** Bulan + tahun saat `nilaiPak >= batasAtas` pertama kali, atau null. */
  naik: { tahun: number; bulan: number } | null;
  /** Jumlah bulan yang telah diiterasi. */
  totalBulan: number;
  /** `batasAtas - nilaiPak_terakhir`; null bila `batasAtas` null. */
  sisaAk: number | null;
}

/**
 * Proyeksi kumulatif AK lintas tahun hingga mencapai `batasAtas` (naik pangkat)
 * atau batas `maxTahun`. Sumber AK per bulan ditentukan oleh callback `akPerBulan`,
 * sehingga cocok untuk semua jenis skenario (FIXED, CUSTOM, MANUAL, AKTUAL+proyeksi).
 */
// ─── Periode usulan terdekat (F3) ────────────────────────────────────────────

export interface PeriodeUsulanInfo {
  id: string;
  nama: string;
  tahun: number;
  /** 1–12; diturunkan dari tanggalEfektif di pemanggil. */
  bulan: number;
  tanggalEfektif: Date;
}

/**
 * Mencari periode kenaikan pangkat terdekat yang jatuh **sesudah** bulan
 * kenaikan pangkat (strictly-after, A2). Periode di bulan yang sama dengan
 * bulan pencapaian AK tidak direkomendasikan karena KP berlaku mulai tanggal
 * tertentu dalam bulan, sedangkan pencapaian bisa di tengah bulan.
 *
 * @param naik - bulan memenuhi syarat AK (tahun + bulan 1-12)
 * @param periodes - daftar periode aktif (urutan bebas); T wajib punya tahun+bulan
 * @returns periode paling awal dengan score > naik, atau null bila tidak ada
 */
export function cariPeriodeUsulanTerdekat<T extends { tahun: number; bulan: number }>(
  naik: { tahun: number; bulan: number },
  periodes: T[]
): T | null {
  const naikScore = naik.tahun * 12 + naik.bulan;
  let best: T | null = null;
  let bestScore = Infinity;
  for (const p of periodes) {
    const score = p.tahun * 12 + p.bulan;
    if (score > naikScore && score < bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Memetakan baris `periodeKenaikanPangkat` mentah ke `PeriodeUsulanInfo`,
 * termasuk turunan `bulan` dari `tanggalEfektif` (local time, `getMonth()+1`).
 * Dedup dari `HitungSkenarioProyeksi` dan `SaranPromosi` yang sebelumnya
 * menduplikasi mapping identik ini — bukan perbaikan timezone, murni dedup.
 */
export function toPeriodeUsulanInfo(
  rows: Array<{ id: string; nama: string; tahun: number; tanggalEfektif: Date }>
): PeriodeUsulanInfo[] {
  return rows.map((r) => ({
    id: r.id,
    nama: r.nama,
    tahun: r.tahun,
    bulan: r.tanggalEfektif.getMonth() + 1,
    tanggalEfektif: r.tanggalEfektif,
  }));
}

// ─── Klasifikasi bucket AK (F5 DSS) ─────────────────────────────────────────

/** Bucket AK untuk dashboard DSS. */
export type BucketAk = "MEMENUHI" | "LAYAK_3" | "LAYAK_6" | "BELUM";

/**
 * Mengklasifikasikan status AK pegawai ke salah satu bucket DSS.
 * Fungsi murni — tanpa I/O, testable.
 *
 * Asumsi proyeksi: `avgAkPerBulan` adalah rata-rata AK bulanan pegawai
 * (dari AkBulanan aktual); bila 0, diklasifikasikan BELUM.
 */
export function klasifikasiAkState(input: {
  currentAk: number;
  batasAtas: number;
  avgAkPerBulan: number;
}): BucketAk {
  if (input.currentAk >= input.batasAtas) return "MEMENUHI";
  if (input.avgAkPerBulan <= 0) return "BELUM";
  const monthsNeeded = Math.ceil(
    (input.batasAtas - input.currentAk) / input.avgAkPerBulan
  );
  if (monthsNeeded <= 3) return "LAYAK_3";
  if (monthsNeeded <= 6) return "LAYAK_6";
  return "BELUM";
}

export function hitungProyeksiMultiTahun(
  input: HitungProyeksiMultiTahunInput
): HitungProyeksiMultiTahunOutput {
  const maxBulan = (input.maxTahun ?? 12) * 12;
  const proyeksi: ProyeksiMultiBulan[] = [];
  let kumulatif = input.nilaiPakAwal;
  let naik: { tahun: number; bulan: number } | null = null;

  for (let offset = 0; offset < maxBulan; offset++) {
    const tahun =
      input.tahunMulai +
      Math.floor((input.bulanMulai - 1 + offset) / 12);
    const bulan = ((input.bulanMulai - 1 + offset) % 12) + 1;

    kumulatif = bulat(kumulatif + input.akPerBulan(tahun, bulan));
    proyeksi.push({ tahun, bulan, nilaiPak: kumulatif });

    if (
      naik === null &&
      input.batasAtas !== null &&
      kumulatif >= input.batasAtas
    ) {
      naik = { tahun, bulan };
      break; // berhenti segera setelah mencapai batas
    }
  }

  const nilaiAkhir = proyeksi.at(-1)?.nilaiPak ?? input.nilaiPakAwal;
  return {
    proyeksi,
    naik,
    totalBulan: proyeksi.length,
    sisaAk: input.batasAtas !== null ? bulat(input.batasAtas - nilaiAkhir) : null,
  };
}
