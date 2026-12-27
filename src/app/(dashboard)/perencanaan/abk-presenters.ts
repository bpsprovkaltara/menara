/**
 * Presenter murni (tanpa React) untuk halaman ringkasan Perencanaan ABK.
 * Pola mengikuti `app/(dashboard)/dashboard/dashboard-presenters.ts`: mengubah
 * output `RekapSelisih` menjadi bentuk siap-render, diuji terpisah di
 * `tests/abk-presenters.test.ts`.
 */

import type { PetaJabatanStatus } from "@/core/use-cases/abk/PetaJabatan";
import { fmtSelisih } from "@/shared/utils/selisih";

/**
 * Subset `RekapSelisihTotal` yang menggerakkan rantai rekonsiliasi. Invarian
 * (dari `RekapSelisih.ts` + `workforce-snapshot.ts`):
 *   pegawaiAktif    = pegawaiTersedia + tugasBelajar + statusTidakLengkap
 *   pegawaiTersedia = terpetakanFormasi + belumTerpetakan + konflik
 *   selisihRiil     = kebutuhan − pegawaiTersedia      (gap tingkat satker)
 *   selisih         = kebutuhan − terpetakanFormasi    (gap tingkat formasi)
 */
export interface RantaiTotal {
  pegawaiAktif: number;
  pegawaiTersedia: number;
  terpetakanFormasi: number;
  belumTerpetakan: number;
  konflik: number;
  tugasBelajar: number;
  statusTidakLengkap: number;
  kebutuhan: number;
  selisihRiil: number;
  selisih: number;
}

export interface RantaiTahap {
  kode: "aktif" | "tersedia" | "terpetakan";
  label: string;
  nilai: number;
}

/** Satu kebocoran rantai — sebuah antrean kerja yang bisa diklik ke Peta Jabatan. */
export interface RantaiLuruh {
  status: PetaJabatanStatus;
  label: string;
  nilai: number;
  /** Tahap mana yang bocor: dari pegawai aktif ke tersedia, atau tersedia ke terpetakan. */
  antara: "aktif-tersedia" | "tersedia-terpetakan";
}

export interface RantaiRekonsiliasi {
  tahap: RantaiTahap[];
  luruh: RantaiLuruh[];
  kebutuhan: number;
  /** Kebutuhan − pegawai tersedia. Negatif berarti kelebihan pegawai. */
  gapSatker: number;
  /** Kebutuhan − terpetakan formasi. Negatif berarti kelebihan pemetaan. */
  gapFormasi: number;
}

export function hitungRantaiRekonsiliasi(total: RantaiTotal): RantaiRekonsiliasi {
  const tahap: RantaiTahap[] = [
    { kode: "aktif", label: "Pegawai aktif", nilai: total.pegawaiAktif },
    { kode: "tersedia", label: "Pegawai tersedia", nilai: total.pegawaiTersedia },
    { kode: "terpetakan", label: "Mengisi formasi", nilai: total.terpetakanFormasi },
  ];

  const luruh: RantaiLuruh[] = [
    {
      status: "TUGAS_BELAJAR",
      label: "Tugas belajar",
      nilai: total.tugasBelajar,
      antara: "aktif-tersedia",
    },
    {
      status: "STATUS_TIDAK_LENGKAP",
      label: "Status belum lengkap",
      nilai: total.statusTidakLengkap,
      antara: "aktif-tersedia",
    },
    {
      status: "BELUM_TERPETAKAN",
      label: "Belum terpetakan",
      nilai: total.belumTerpetakan,
      antara: "tersedia-terpetakan",
    },
    {
      status: "KONFLIK",
      label: "Konflik satuan kerja",
      nilai: total.konflik,
      antara: "tersedia-terpetakan",
    },
  ];

  return {
    tahap,
    luruh,
    kebutuhan: total.kebutuhan,
    gapSatker: total.selisihRiil,
    gapFormasi: total.selisih,
  };
}

export type NadaHeadline = "kekurangan" | "kelebihan" | "seimbang";

export interface HeadlineAbk {
  nada: NadaHeadline;
  teks: string;
}

/**
 * Kalimat takeaway InsightBand: angka besar sudah membawa persen pemenuhan,
 * headline ini menyebut arah dan lokasi terberatnya. Menggantikan blok
 * `headline` inline yang dulu ada di `page.tsx`.
 */
export function ringkasHeadlineAbk(
  baris: Array<{ satkerNama: string; selisihRiil: number }>,
  tahun: number | null,
): HeadlineAbk {
  if (baris.length === 0) {
    return { nada: "seimbang", teks: "Belum ada data ABK untuk tahun ini." };
  }

  const kekurangan = baris
    .filter((b) => b.selisihRiil > 0)
    .sort((a, b) => b.selisihRiil - a.selisihRiil);
  if (kekurangan.length > 0) {
    const jumlah = kekurangan.reduce((s, b) => s + b.selisihRiil, 0);
    const terbesar = kekurangan[0]!;
    return {
      nada: "kekurangan",
      teks: `Kekurangan ${jumlah} pegawai di ${kekurangan.length} satker — terbesar di ${terbesar.satkerNama} (${fmtSelisih(terbesar.selisihRiil)}).`,
    };
  }

  const kelebihan = baris
    .filter((b) => b.selisihRiil < 0)
    .sort((a, b) => a.selisihRiil - b.selisihRiil);
  if (kelebihan.length > 0) {
    const jumlah = kelebihan.reduce((s, b) => s - b.selisihRiil, 0);
    const terbanyak = kelebihan[0]!;
    return {
      nada: "kelebihan",
      teks: `Kelebihan ${jumlah} pegawai di ${kelebihan.length} satker — terbanyak di ${terbanyak.satkerNama} (${fmtSelisih(terbanyak.selisihRiil)}).`,
    };
  }

  const sufiksTahun = tahun == null ? "" : ` tahun ${tahun}`;
  return {
    nada: "seimbang",
    teks: `Kebutuhan dan ketersediaan pegawai seimbang di seluruh satker${sufiksTahun}.`,
  };
}

/** Satu satker: agregat gap dari RekapSelisih. */
export interface SatkerKonsolidasi {
  satkerId: string;
  satkerNama: string;
  satkerKode: string | null;
  kebutuhan: number;
  pegawaiTersedia: number;
  terpetakanFormasi: number;
  selisihRiil: number;
}

/** Urutkan baris rekap per satker, gap terbesar dulu — bentuk siap-tampil untuk TabelKonsolidasiSatker. */
export function ringkasKonsolidasiSatker(
  baris: ReadonlyArray<{
    satkerId: string;
    satkerNama: string;
    satkerKode: string | null;
    kebutuhan: number;
    pegawaiTersedia: number;
    terpetakanFormasi: number;
    selisihRiil: number;
  }>,
): SatkerKonsolidasi[] {
  return [...baris]
    .sort((a, b) => b.selisihRiil - a.selisihRiil)
    .map((b) => ({
      satkerId: b.satkerId,
      satkerNama: b.satkerNama,
      satkerKode: b.satkerKode,
      kebutuhan: b.kebutuhan,
      pegawaiTersedia: b.pegawaiTersedia,
      terpetakanFormasi: b.terpetakanFormasi,
      selisihRiil: b.selisihRiil,
    }));
}

/** Satu segmen meter komposisi kebutuhan formasi. */
export interface SegmenKomposisi {
  kode: "terpetakan" | "belum" | "konflik" | "kurang";
  label: string;
  jumlah: number;
  /** jumlah / skala * 100; skala = max(kebutuhan, pegawaiTersedia); 0 bila skala 0. */
  lebarPersen: number;
}

export interface KomposisiFormasi {
  kebutuhan: number;
  /** Selalu empat elemen, urutan tetap: terpetakan, belum, konflik, kurang. */
  segmen: SegmenKomposisi[];
}

/**
 * Komposisi kebutuhan formasi satu tahun untuk meter `aside` InsightBand: berapa
 * kursi terisi bersih, berapa diisi pegawai yang belum/konflik dipetakan, dan
 * berapa yang masih kurang. `kurang = max(0, kebutuhan − pegawaiTersedia)` — gap
 * tingkat satker; sama dengan `RekapSelisihTotal.selisihRiil` saat positif. Lebar
 * disetarakan ke `skala = max(kebutuhan, pegawaiTersedia)` supaya kasus kelebihan
 * pegawai tetap muat 100% lebar bar (mengikuti `hitungPemenuhan`).
 */
export function ringkasKomposisiFormasi(total: {
  kebutuhan: number;
  terpetakanFormasi: number;
  belumTerpetakan: number;
  konflik: number;
  pegawaiTersedia: number;
}): KomposisiFormasi {
  const kurang = Math.max(0, total.kebutuhan - total.pegawaiTersedia);
  const skala = Math.max(total.kebutuhan, total.pegawaiTersedia);
  const lebar = (n: number) => (skala === 0 ? 0 : (n / skala) * 100);

  const segmen: SegmenKomposisi[] = [
    {
      kode: "terpetakan",
      label: "Terpetakan",
      jumlah: total.terpetakanFormasi,
      lebarPersen: lebar(total.terpetakanFormasi),
    },
    {
      kode: "belum",
      label: "Belum terpetakan",
      jumlah: total.belumTerpetakan,
      lebarPersen: lebar(total.belumTerpetakan),
    },
    {
      kode: "konflik",
      label: "Konflik",
      jumlah: total.konflik,
      lebarPersen: lebar(total.konflik),
    },
    { kode: "kurang", label: "Kurang", jumlah: kurang, lebarPersen: lebar(kurang) },
  ];

  return { kebutuhan: total.kebutuhan, segmen };
}

/** Satu batang infografis rantai pemenuhan di `aside` InsightBand. */
export interface BatangRantai {
  kode: RantaiTahap["kode"];
  label: string;
  nilai: number;
  /** nilai / skala * 100; 0 bila skala 0. */
  lebarPersen: number;
}

export interface SkalaRantaiPemenuhan {
  batang: BatangRantai[];
  kebutuhan: number;
  /** Posisi penanda kebutuhan di sepanjang batang (0–100); `null` bila kebutuhan 0. */
  penandaPersen: number | null;
}

/**
 * Skala bersama tiga batang rantai (pegawai aktif → tersedia → mengisi
 * formasi) dan penanda kebutuhan. `skala = max(aktif, tersedia, terpetakan,
 * kebutuhan)` supaya batang terpanjang atau penanda kebutuhan tepat 100% —
 * kasus kekurangan menampilkan penanda di kanan ujung batang, kasus kelebihan
 * menampilkannya di dalam batang.
 */
export function skalaRantaiPemenuhan(rantai: RantaiRekonsiliasi): SkalaRantaiPemenuhan {
  const skala = Math.max(rantai.kebutuhan, ...rantai.tahap.map((t) => t.nilai), 0);
  const persen = (n: number) => (skala === 0 ? 0 : Math.min(100, (Math.max(0, n) / skala) * 100));
  return {
    batang: rantai.tahap.map((t) => ({
      kode: t.kode,
      label: t.label,
      nilai: t.nilai,
      lebarPersen: persen(t.nilai),
    })),
    kebutuhan: rantai.kebutuhan,
    penandaPersen: rantai.kebutuhan > 0 ? persen(rantai.kebutuhan) : null,
  };
}
