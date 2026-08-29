/**
 * Format selisih ABK bertanda eksplisit: positif = kekurangan (`+3`), negatif =
 * kelebihan (`-2`), nol = `0`. Tanda selalu ada di teks supaya arah selisih
 * tidak bergantung pada warna saja (WCAG 2.2 — status bukan warna-saja).
 *
 * Dulu disalin verbatim di tiga tempat (`perencanaan/page.tsx`,
 * `kepala/abk/page.tsx`, `abk-charts.tsx`); DESIGN.md menaruh ambang ekstraksi
 * di lebih dari dua tempat.
 */
export function fmtSelisih(selisih: number): string {
  return selisih > 0 ? `+${selisih}` : String(selisih);
}

/** Nada selisih untuk memilih warna/ikon penguat — bukan satu-satunya pembawa arti. */
export type NadaSelisih = "kekurangan" | "kelebihan" | "seimbang";

export function nadaSelisih(selisih: number): NadaSelisih {
  if (selisih > 0) return "kekurangan";
  if (selisih < 0) return "kelebihan";
  return "seimbang";
}
