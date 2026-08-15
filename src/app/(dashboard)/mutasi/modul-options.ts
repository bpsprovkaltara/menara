export type Modul = "mutasi" | "tugas-belajar";

/**
 * Pilihan modul aktif halaman Mutasi & Tugas Belajar. Dipindahkan dari
 * `modul-tabs.tsx` saat segmented control pill diganti `FilterChips` generik —
 * datanya tetap dibutuhkan untuk membangun item chip.
 */
export const MODUL_OPTIONS: { value: Modul; label: string }[] = [
  { value: "mutasi", label: "Mutasi" },
  { value: "tugas-belajar", label: "Tugas Belajar" },
];
