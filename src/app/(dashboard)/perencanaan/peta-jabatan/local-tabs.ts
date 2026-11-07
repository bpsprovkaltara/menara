import {
  type SectionTab,
} from "@/presentation/components/patterns/section-tabs";

/**
 * Tab lokal yang menghubungkan Peta Jabatan dan Katalog Jabatan — dua wajah
 * dari referensi jabatan/kursi, sama-sama `SUPER_ADMIN`/`ADMIN`. Keduanya
 * tetap menyalakan tab global "Peta Jabatan" yang sama (lihat
 * `matchPrefixes` di `section-tab-config.ts`); strip ini cuma switcher
 * antar dua halamannya, bukan nav global baru.
 */
export const FORMASI_JABATAN_TABS: SectionTab[] = [
  { href: "/perencanaan/peta-jabatan", label: "Formasi" },
  { href: "/perencanaan/jabatan", label: "Katalog Jabatan" },
];
