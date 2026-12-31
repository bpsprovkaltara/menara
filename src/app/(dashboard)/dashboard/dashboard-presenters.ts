/**
 * Presenter murni dashboard: mengubah hasil use case menjadi bentuk siap
 * render. Tanpa React dan tanpa akses data; diuji di
 * `tests/dashboard-redesign.test.ts`.
 */

import type { AktivitasItem } from "@/core/use-cases/dashboard/AktivitasTerakhir";
import type { AgendaKepegawaianResult } from "@/core/use-cases/dashboard/AgendaKepegawaian";
import type {
  GolonganSubJumlah,
  RumpunJenjangJumlah,
  UsiaGenderJumlah,
} from "@/core/use-cases/dashboard/RingkasanStatistikSDM";
import { JENJANG_KEYWORDS, normalisasiRumpun } from "@/shared/utils/jabatan";
import type { PemenuhanSlice } from "@/shared/utils/pemenuhan";
import { labelSingkatSatker } from "@/shared/utils/satker";

const jumlahkan = (angka: number[]) => angka.reduce((a, b) => a + b, 0);

export const persen = (bagian: number, total: number) =>
  total > 0 ? Math.round((bagian / total) * 100) : 0;

// ── Waktu ───────────────────────────────────────────────────────────────────
// Kolom @db.Date dibaca sebagai tengah malam UTC; "sekarang" dibaca di WITA.

const WITA = "Asia/Makassar";
const hariWita = new Intl.DateTimeFormat("sv-SE", { timeZone: WITA });
const jamWita = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: WITA });
const pukulWita = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: WITA });
const tanggalPendekWita = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: WITA });
const tanggalLengkapWita = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: WITA });
const tanggalPendek = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const tanggalPanjang = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" });
const namaBulan = new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" });

export function sapaanWaktu(kini: Date): string {
  const jam = Number(jamWita.format(kini));
  if (jam < 11) return "Selamat pagi";
  if (jam < 15) return "Selamat siang";
  if (jam < 19) return "Selamat sore";
  return "Selamat malam";
}

export const tanggalHariIni = (kini: Date) => tanggalLengkapWita.format(kini);

export function waktuRelatif(waktu: Date, kini: Date): string {
  const menit = Math.floor((kini.getTime() - waktu.getTime()) / 60_000);
  if (menit < 1) return "Baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  const hari = hariWita.format(waktu);
  if (hari === hariWita.format(kini)) return `${Math.floor(menit / 60)} jam lalu`;
  const kemarin = new Date(kini.getTime() - 86_400_000);
  const pukul = pukulWita.format(waktu);
  return hari === hariWita.format(kemarin)
    ? `Kemarin, ${pukul}`
    : `${tanggalPendekWita.format(waktu)}, ${pukul}`;
}

// ── Aktivitas ───────────────────────────────────────────────────────────────

const KATA_KERJA_AKTIVITAS: Record<string, string> = {
  Ditambahkan: "ditambahkan",
  Diubah: "diubah",
  Dihapus: "dihapus",
  "Status diubah": "berubah status",
};

/**
 * `item.nama` adalah pegawai pemilik data, bukan orang yang mengubahnya, jadi
 * kalimatnya pasif: "AK Bulanan Rina diubah".
 */
export function buatKalimatAktivitas(item: AktivitasItem): string {
  const kata = KATA_KERJA_AKTIVITAS[item.aksi] ?? item.aksi.toLowerCase();
  return `${item.entitas} ${item.nama} ${kata}`;
}

// ── Jabatan fungsional ──────────────────────────────────────────────────────

export interface RumpunBaris {
  rumpun: string;
  jumlah: number;
  jenjang: Array<{ nama: string; jumlah: number }>;
}

// JENJANG_KEYWORDS menulis keterampilan dari Penyelia ke Pemula; chart membaca
// kedua jalur dari jenjang terendah.
const JENJANG_URUT = [
  ...JENJANG_KEYWORDS.filter((j) => j.startsWith("Ahli")),
  ...JENJANG_KEYWORDS.filter((j) => !j.startsWith("Ahli")).reverse(),
];
const urutanJenjang = (nama: string) => {
  const i = JENJANG_URUT.indexOf(nama);
  return i < 0 ? JENJANG_URUT.length : i;
};

/**
 * Rumpun × jenjang, terbanyak dulu. Jabatan fungsional yang teksnya tidak
 * terbaca tetap muncul sebagai baris sisa, supaya jumlah bar sama dengan angka
 * besar di atasnya.
 */
export function susunRumpun(data: RumpunJenjangJumlah[], totalFungsional: number): RumpunBaris[] {
  const peta = new Map<string, Map<string, number>>();
  for (const d of data) {
    const rumpun = normalisasiRumpun(d.rumpun);
    const jenjang = peta.get(rumpun) ?? new Map<string, number>();
    jenjang.set(d.jenjang, (jenjang.get(d.jenjang) ?? 0) + d.jumlah);
    peta.set(rumpun, jenjang);
  }
  const baris = [...peta]
    .map(([rumpun, jenjang]) => ({
      rumpun,
      jumlah: jumlahkan([...jenjang.values()]),
      jenjang: [...jenjang]
        .map(([nama, jumlah]) => ({ nama, jumlah }))
        .sort((a, b) => urutanJenjang(a.nama) - urutanJenjang(b.nama)),
    }))
    .sort((a, b) => b.jumlah - a.jumlah || a.rumpun.localeCompare(b.rumpun));
  const sisa = totalFungsional - jumlahkan(baris.map((b) => b.jumlah));
  return sisa > 0
    ? [
        ...baris,
        {
          rumpun: "Rumpun belum terbaca",
          jumlah: sisa,
          jenjang: [{ nama: "Jenjang belum terbaca", jumlah: sisa }],
        },
      ]
    : baris;
}

// ── Golongan ────────────────────────────────────────────────────────────────

export interface GolonganKelompok {
  utama: string;
  jumlah: number;
  ruang: Array<{ sub: string; jumlah: number }>;
}

export function susunGolongan(
  data: GolonganSubJumlah[],
  totalPegawai: number,
): { kelompok: GolonganKelompok[]; maks: number; diLuar: number } {
  const peta = new Map<string, GolonganKelompok>();
  for (const { utama, sub, jumlah } of data) {
    const kelompok = peta.get(utama) ?? { utama, jumlah: 0, ruang: [] };
    kelompok.jumlah += jumlah;
    kelompok.ruang.push({ sub, jumlah });
    peta.set(utama, kelompok);
  }
  return {
    kelompok: [...peta.values()],
    maks: Math.max(1, ...data.map((d) => d.jumlah)),
    diLuar: totalPegawai - jumlahkan(data.map((d) => d.jumlah)),
  };
}

// ── Piramida usia ───────────────────────────────────────────────────────────

/** Skala minimum: tanpa ini satker berisi 2–3 orang mendapat figur raksasa. */
const SKALA_USIA_MIN = 15;
/** Lebih rapat dari ini figur tidak lagi terbaca sebagai orang. */
const FIGUR_MAKS = 40;

export function susunPiramida(data: UsiaGenderJumlah[], totalPegawai: number) {
  const skala = Math.max(SKALA_USIA_MIN, ...data.flatMap((d) => [d.lk, d.pr]));
  const lk = jumlahkan(data.map((d) => d.lk));
  const pr = jumlahkan(data.map((d) => d.pr));
  const terbanyak = data.reduce<UsiaGenderJumlah | null>(
    (a, b) => (b.lk + b.pr > (a ? a.lk + a.pr : 0) ? b : a),
    null,
  );
  const jelang = data.at(-1);
  return {
    skala,
    perFigur: Math.ceil(skala / FIGUR_MAKS),
    lk,
    pr,
    terbanyak: terbanyak && {
      kelompok: terbanyak.kelompok,
      persen: persen(terbanyak.lk + terbanyak.pr, lk + pr),
    },
    /** Kelompok tertua (≥ 56 tahun). */
    jelangPensiun: jelang ? jelang.lk + jelang.pr : 0,
    /** Tanpa tanggal lahir atau jenis kelamin, jadi tidak tergambar. */
    tidakTergambar: totalPegawai - lk - pr,
  };
}

// ── Kebutuhan ABK ───────────────────────────────────────────────────────────

export interface KebutuhanSatker extends PemenuhanSlice {
  satkerId: string;
  nama: string;
  provinsi: boolean;
}

export type Kursi = "terpetakan" | "konflik" | "belumDipetakan" | "kelebihan" | "kurang";

/**
 * Satu elemen per kotak. Kelebihan diambil dari yang terpetakan dulu, supaya
 * konflik dan yang belum dipetakan (perlu ditindaklanjuti) tetap terlihat.
 */
export function susunKursi(s: PemenuhanSlice): Kursi[] {
  const isi = (kode: Kursi, n: number) => Array<Kursi>(Math.max(0, n)).fill(kode);
  const lebih = Math.max(0, s.tersedia - s.kebutuhan);
  const tersisa = [
    ...isi("terpetakan", s.terpetakan),
    ...isi("belumDipetakan", s.belumTerpetakan),
    ...isi("konflik", s.konflik),
  ].slice(lebih);
  const ambil = (kode: Kursi) => tersisa.filter((k) => k === kode);
  return [
    ...ambil("terpetakan"),
    ...ambil("konflik"),
    ...ambil("belumDipetakan"),
    ...isi("kelebihan", lebih),
    ...isi("kurang", s.kebutuhan - s.tersedia),
  ];
}

const kekurangan = (baris: KebutuhanSatker[]) =>
  jumlahkan(baris.map((b) => Math.max(0, b.kebutuhan - b.tersedia)));

export function susunKebutuhan(baris: KebutuhanSatker[], satkerId: string | null) {
  const provinsi = baris.filter((b) => b.provinsi);
  const kabkota = baris
    .filter((b) => !b.provinsi)
    .sort((a, b) => b.kebutuhan - b.tersedia - (a.kebutuhan - a.tersedia));

  const panjang = (b: KebutuhanSatker) => Math.max(b.kebutuhan, b.tersedia);
  // Provinsi jauh lebih besar, jadi dilipat dua baris; satu kotak tetap sama
  // lebar di semua satker.
  const kolom = Math.min(
    60,
    Math.max(20, ...kabkota.map(panjang), ...provinsi.map((b) => Math.ceil(panjang(b) / 2))),
  );

  const kurang = kekurangan(baris);
  const terpilih = baris.find((b) => b.satkerId === satkerId);
  let kalimat: string;
  if (satkerId && !terpilih) {
    kalimat = "Satuan kerja ini belum punya data ABK.";
  } else if (terpilih) {
    const selisih = terpilih.kebutuhan - terpilih.tersedia;
    const ekor =
      selisih > 0 ? `masih kurang ${selisih}` : selisih < 0 ? `kelebihan ${-selisih}` : "sudah terpenuhi";
    kalimat = `${terpilih.nama}: ${terpilih.tersedia} pegawai dari kebutuhan ${terpilih.kebutuhan}, ${ekor}.`;
  } else if (kurang === 0) {
    kalimat = "Kebutuhan pegawai di semua satuan kerja sudah terpenuhi.";
  } else if (provinsi.length && kabkota.length) {
    kalimat = `Masih kurang ${kurang} pegawai: ${kekurangan(provinsi)} di provinsi, ${kekurangan(kabkota)} di kabupaten/kota.`;
  } else {
    kalimat = `Masih kurang ${kurang} pegawai.`;
  }
  return { provinsi, kabkota, kolom, kalimat };
}

// ── Perlu tindakan ──────────────────────────────────────────────────────────

export interface TindakanItem {
  key: string;
  jumlah: number;
  judul: string;
  keterangan: string;
  href: string;
}

function sebaran(baris: KebutuhanSatker[], pilih: (b: KebutuhanSatker) => number): string {
  const isi = baris.filter((b) => pilih(b) > 0).sort((a, b) => pilih(b) - pilih(a));
  if (isi.length === 1) return `Semuanya di ${isi[0].nama}`;
  return isi.length ? `Terbanyak di ${isi[0].nama} (${pilih(isi[0])})` : "";
}

export function susunTindakan({
  agenda,
  antreanLayanan,
  kebutuhan,
  href,
}: {
  agenda: AgendaKepegawaianResult;
  antreanLayanan: number;
  kebutuhan: KebutuhanSatker[];
  href: Record<"usulan" | "kpLayak" | "pensiun" | "belumDipetakan" | "konflik", string>;
}): TindakanItem[] {
  const periode = agenda.periodeKp.find((p) => p.jumlahUsulan > 0);
  const pensiun = agenda.pensiun.daftar[0];
  return [
    {
      key: "usulan",
      jumlah: agenda.usulanMenunggu,
      judul: "Usulan KP menunggu verifikasi",
      keterangan: periode
        ? `Usulan terdekat: periode ${tanggalPanjang.format(periode.tanggalEfektif)}`
        : "Belum ada periode dalam 6 bulan",
      href: href.usulan,
    },
    {
      key: "layanan",
      jumlah: antreanLayanan,
      judul: "Tiket layanan menunggu tanggapan",
      keterangan: "Di antrean Anda",
      href: "/layanan/antrean",
    },
    {
      key: "kp-layak",
      jumlah: agenda.kenaikanPangkat.count,
      judul: "Layak naik pangkat ≤ 3 bulan",
      keterangan: "Angka kredit segera cukup",
      href: href.kpLayak,
    },
    {
      key: "pensiun",
      jumlah: agenda.pensiun.count,
      judul: "Pensiun ≤ 6 bulan",
      keterangan: pensiun ? `Terdekat ${tanggalPanjang.format(pensiun.tanggal)}` : "",
      href: href.pensiun,
    },
    {
      key: "belum-dipetakan",
      jumlah: jumlahkan(kebutuhan.map((b) => b.belumTerpetakan)),
      judul: "Belum dipetakan ke formasi",
      keterangan: sebaran(kebutuhan, (b) => b.belumTerpetakan),
      href: href.belumDipetakan,
    },
    {
      key: "konflik",
      jumlah: jumlahkan(kebutuhan.map((b) => b.konflik)),
      judul: "Pemetaan formasi konflik",
      keterangan: sebaran(kebutuhan, (b) => b.konflik),
      href: href.konflik,
    },
  ].filter((item) => item.jumlah > 0);
}

// ── Agenda ──────────────────────────────────────────────────────────────────

export interface AgendaBulan {
  key: number;
  label: string;
  acara: Array<{ key: string; judul: string; tanggal: string; rincian: string }>;
}

/**
 * Acara per bulan kalender. Jendela enam bulan bisa menyentuh tujuh bulan:
 * bulan berjalan hanya ditampilkan bila masih ada acara di dalamnya, supaya
 * jumlah pensiun di sini selalu sama dengan angka di panel tindakan.
 */
export function susunAgenda(agenda: AgendaKepegawaianResult, kini: Date): AgendaBulan[] {
  const [tahun, bulan] = hariWita.format(kini).split("-").map(Number);
  const indeksAwal = tahun * 12 + bulan - 1;
  const semua = [
    ...agenda.periodeKp.map((p) => ({
      waktu: p.tanggalEfektif,
      judul: "Periode KP",
      rincian: `${p.jumlahUsulan} usulan`,
    })),
    ...agenda.pensiun.daftar.map((p) => ({
      waktu: p.tanggal,
      judul: "Pensiun",
      rincian: `${p.nama}, ${labelSingkatSatker(p.satker)}`,
    })),
  ].sort((a, b) => a.waktu.getTime() - b.waktu.getTime());

  const perBulan = new Map<number, AgendaBulan["acara"]>();
  let indeksAkhir = indeksAwal + 6;
  for (const [i, { waktu, judul, rincian }] of semua.entries()) {
    const indeks = waktu.getUTCFullYear() * 12 + waktu.getUTCMonth();
    indeksAkhir = Math.max(indeksAkhir, indeks);
    const acara = perBulan.get(indeks) ?? [];
    acara.push({ key: `${i}`, judul, tanggal: tanggalPendek.format(waktu), rincian });
    perBulan.set(indeks, acara);
  }

  const hasil: AgendaBulan[] = [];
  for (let indeks = indeksAwal; indeks <= indeksAkhir; indeks++) {
    const acara = perBulan.get(indeks) ?? [];
    if (indeks === indeksAwal && acara.length === 0) continue;
    const tahunIni = Math.floor(indeks / 12);
    const nama = namaBulan.format(new Date(Date.UTC(tahunIni, indeks % 12, 1)));
    hasil.push({
      key: indeks,
      label: hasil.length === 0 || indeks % 12 === 0 ? `${nama} ${tahunIni}` : nama,
      acara,
    });
  }
  return hasil;
}
