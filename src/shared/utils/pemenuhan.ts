/**
 * Perhitungan pemenuhan jabatan ABK (kebutuhan vs pegawai tersedia, dengan
 * rincian pemetaan) — fungsi murni tanpa React, dipakai bersama oleh
 * `DashboardHero` dan halaman ringkasan Perencanaan.
 *
 * Dulu tinggal di `app/(dashboard)/dashboard/dashboard-presenters.ts`; dipindah
 * ke sini saat halaman ringkasan Perencanaan ikut memakainya, mengikuti
 * konvensi promosi helper bersama yang file itu tetapkan. Re-export di
 * `dashboard-presenters.ts` menjaga importer lama (termasuk test) tetap jalan.
 */

/**
 * Slice pemenuhan ABK untuk satu satker atau total. Invarian: `tersedia ===
 * terpetakan + belumTerpetakan + konflik` (lihat `pegawaiTersedia` di
 * `workforce-snapshot.ts`).
 */
export interface PemenuhanSlice {
  kebutuhan: number;
  tersedia: number;
  terpetakan: number;
  belumTerpetakan: number;
  konflik: number;
}

/** Satu segmen terisi pada bar bertumpuk pemenuhan (jumlah > 0 saja). */
export interface SegmenPemenuhan {
  kode: "terpetakan" | "belumDipetakan" | "konflik";
  label: string;
  jumlah: number;
  /** Persen lebar terhadap skala bar (skala = max(kebutuhan, tersedia)). */
  lebar: number;
}

export interface PemenuhanHasil {
  /** Persentase sebenarnya — boleh >100 (kelebihan pegawai). */
  persen: number;
  /** max(0, kebutuhan − tersedia). */
  kekurangan: number;
  /** max(0, tersedia − kebutuhan). */
  kelebihan: number;
  /** Pemetaan formasi yang bentrok — diangkat ke permukaan supaya pembaca
      tidak perlu menyisir `segmen` (segmen ber-jumlah 0 dibuang). */
  konflik: number;
  /** Segmen terisi untuk bar bertumpuk, urutan tetap terpetakan → belum → konflik. */
  segmen: SegmenPemenuhan[];
  /** Persen track kosong (gap tak berlabel) — 0 saat tersedia > kebutuhan. */
  lebarSisa: number;
}

/**
 * `kebutuhan === 0` atau slice `null` (satker tanpa data ABK) → `null`, hindari
 * bagi nol dan hindari diam-diam menampilkan angka provinsi untuk satker kosong.
 */
export function hitungPemenuhan(slice: PemenuhanSlice | null): PemenuhanHasil | null {
  if (!slice || slice.kebutuhan === 0) return null;
  const { kebutuhan, tersedia, terpetakan, belumTerpetakan, konflik } = slice;
  // skala = max(kebutuhan, tersedia): supaya kasus kelebihan (tersedia > kebutuhan)
  // tetap muat 100% lebar bar, tidak meluber.
  const skala = Math.max(kebutuhan, tersedia);
  const sumberSegmen: Array<[SegmenPemenuhan["kode"], string, number]> = [
    ["terpetakan", "Terpetakan", terpetakan],
    ["belumDipetakan", "Belum dipetakan", belumTerpetakan],
    ["konflik", "Konflik", konflik],
  ];
  const segmen = sumberSegmen
    .filter(([, , jumlah]) => jumlah > 0)
    .map(([kode, label, jumlah]) => ({ kode, label, jumlah, lebar: (jumlah / skala) * 100 }));
  const lebarTerisi = segmen.reduce((total, s) => total + s.lebar, 0);
  return {
    persen: Math.round((tersedia / kebutuhan) * 100),
    kekurangan: Math.max(0, kebutuhan - tersedia),
    kelebihan: Math.max(0, tersedia - kebutuhan),
    konflik,
    segmen,
    lebarSisa: Math.max(0, 100 - lebarTerisi),
  };
}
