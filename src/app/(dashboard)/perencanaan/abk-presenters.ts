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

/** Satu langkah grafik air terjun alur pegawai → formasi. */
export interface LangkahAlur {
  label: string;
  /** "total" berdiri dari nol; "kurang" melayang turun dari total berjalan. */
  jenis: "total" | "kurang";
  nilai: number;
  /** Pangkal batang (0 untuk total, total berjalan − nilai untuk kurang). */
  dasar: number;
}

/**
 * Langkah grafik air terjun dari rantai rekonsiliasi: pegawai aktif, dikurangi
 * tugas belajar dan status belum lengkap, menjadi tersedia; dikurangi belum
 * terpetakan dan konflik, menjadi mengisi formasi. Total memakai angka tahap
 * apa adanya; kebocoran melayang dari total sebelumnya.
 */
export function langkahAlurPegawai(rantai: RantaiRekonsiliasi): LangkahAlur[] {
  const [aktif, tersedia, terpetakan] = rantai.tahap;
  const luruh = (antara: RantaiLuruh["antara"]) => rantai.luruh.filter((l) => l.antara === antara);
  const langkah: LangkahAlur[] = [];
  const tambahTotal = (t: RantaiTahap | undefined) => {
    if (t) langkah.push({ label: t.label, jenis: "total", nilai: t.nilai, dasar: 0 });
    return t?.nilai ?? 0;
  };
  const tambahKurang = (daftar: RantaiLuruh[], mulai: number) => {
    let jalan = mulai;
    for (const l of daftar) {
      const nilai = Math.min(Math.max(0, l.nilai), jalan);
      jalan -= nilai;
      langkah.push({ label: l.label, jenis: "kurang", nilai, dasar: jalan });
    }
  };
  tambahKurang(luruh("aktif-tersedia"), tambahTotal(aktif));
  tambahKurang(luruh("tersedia-terpetakan"), tambahTotal(tersedia));
  tambahTotal(terpetakan);
  return langkah;
}

/** Satu blok batang tersegmen kursi kebutuhan di `aside` InsightBand. */
export interface BlokKursi {
  kode: SegmenKomposisi["kode"];
  label: string;
  jumlah: number;
  /** Porsi dari seluruh batang (0–100), dibulatkan. */
  persen: number;
}

/**
 * Blok batang tersegmen dari komposisi kebutuhan: terisi formasi, diisi
 * pegawai yang belum terpetakan, konflik, dan kursi yang masih kurang. Segmen
 * nol dibuang. Keseluruhan = max(kebutuhan, pegawai tersedia), mengikuti
 * `ringkasKomposisiFormasi`.
 */
export function blokKursiKebutuhan(komposisi: KomposisiFormasi): BlokKursi[] {
  const label: Record<SegmenKomposisi["kode"], string> = {
    terpetakan: "Terisi formasi",
    belum: "Belum terpetakan",
    konflik: "Konflik",
    kurang: "Kursi kosong",
  };
  return komposisi.segmen
    .filter((s) => s.jumlah > 0)
    .map((s) => ({ kode: s.kode, label: label[s.kode], jumlah: s.jumlah, persen: Math.round(s.lebarPersen) }));
}

/** Satu baris grafik selisih per satker (positif = kekurangan). */
export interface SelisihSatker {
  satkerId: string;
  label: string;
  selisih: number;
}

/** Selisih per satker untuk grafik divergen, kekurangan terbesar di atas. */
export function selisihPerSatker(
  baris: ReadonlyArray<{ satkerId: string; satkerNama: string; selisihRiil: number }>,
  singkat: (nama: string) => string = (n) => n,
): SelisihSatker[] {
  return [...baris]
    .sort((a, b) => b.selisihRiil - a.selisihRiil || a.satkerNama.localeCompare(b.satkerNama))
    .map((b) => ({ satkerId: b.satkerId, label: singkat(b.satkerNama), selisih: b.selisihRiil }));
}
