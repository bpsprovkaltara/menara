import type { AktivitasItem } from "@/core/use-cases/dashboard/AktivitasTerakhir";
import type { PemenuhanHasil } from "@/shared/utils/pemenuhan";

// Re-export: helper ini dulang didefinisikan lokal di sini. Dipindah ke
// `@/shared/utils/satker` agar bisa dipakai bersama oleh SatkerFilterChips
// di seluruh halaman; re-export menjaga `tests/dashboard-redesign.test.ts`
// tetap mengimpor dari sini tanpa perubahan.
export { labelSingkatSatker } from "@/shared/utils/satker";

const KATA_KERJA_AKTIVITAS: Record<string, string> = {
  Ditambahkan: "menambahkan",
  Diubah: "mengubah",
  Dihapus: "menghapus",
  "Status diubah": "mengubah status",
};

export function buatKalimatAktivitas(item: AktivitasItem): string {
  const kataKerja = KATA_KERJA_AKTIVITAS[item.aksi] ?? item.aksi.toLowerCase();
  return `${item.nama} ${kataKerja} ${item.entitas}`;
}

// Perhitungan pemenuhan jabatan ABK dipindah ke `@/shared/utils/pemenuhan`
// agar halaman ringkasan Perencanaan ikut memakainya. Re-export menjaga
// importer lama (`dashboard-hero.tsx`, `tests/dashboard-redesign.test.ts`).
export {
  hitungPemenuhan,
  type PemenuhanSlice,
  type SegmenPemenuhan,
  type PemenuhanHasil,
} from "@/shared/utils/pemenuhan";

/** Nada baris atensi hero — menentukan ikon dan warna, bukan satu-satunya pembawa arti. */
export type NadaAtensi = "kekurangan" | "konflik" | "aman";

export interface AtensiPemenuhan {
  nada: NadaAtensi;
  /** Kalimat siap render, mis. "26 formasi belum terisi · 4 pemetaan konflik". */
  teks: string;
}

/**
 * Satu kalimat "apa yang perlu diurus" dari hasil pemenuhan ABK — angka
 * `kekurangan` dan `konflik` sudah dihitung `hitungPemenuhan` tapi sebelumnya
 * tidak pernah dirender. `null` bila tidak ada data ABK sama sekali; hero
 * menyembunyikan barisnya, bukan menampilkan nol yang menyesatkan.
 *
 * Kelebihan pegawai (`tersedia > kebutuhan`) sengaja **tidak** jadi peringatan:
 * itu kondisi yang perlu dibaca di halaman perencanaan, bukan alarm di hero.
 */
export function ringkasAtensiPemenuhan(hasil: PemenuhanHasil | null): AtensiPemenuhan | null {
  if (!hasil) return null;

  const { kekurangan, konflik } = hasil;
  const klausaKonflik = `${konflik} pemetaan konflik`;

  if (kekurangan > 0) {
    const teks = `${kekurangan} formasi belum terisi`;
    return { nada: "kekurangan", teks: konflik > 0 ? `${teks} · ${klausaKonflik}` : teks };
  }
  if (konflik > 0) return { nada: "konflik", teks: klausaKonflik };

  return { nada: "aman", teks: "Formasi terpenuhi, pemetaan bersih" };
}
