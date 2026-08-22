const SATKER_PREFIX = /^BPS (?:Provinsi Kalimantan Utara|Kabupaten |Kota )/i;

/**
 * Menormalisasi nama unit BPS (`BPS Provinsi Kalimantan Utara`,
 * `BPS Kabupaten Malinau`, `BPS Kota Tarakan`) menjadi label wilayah yang
 * ringkas untuk chip/kontrol sempit. Nama yang tidak mengikuti pola BPS
 * dikembalikan apa adanya.
 */
export function labelSingkatSatker(nama: string): string {
  if (/^BPS Provinsi Kalimantan Utara$/i.test(nama)) return "Provinsi";
  return nama.replace(SATKER_PREFIX, "");
}
