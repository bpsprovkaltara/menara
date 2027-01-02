import type { CSSProperties } from "react";

/**
 * Urutan muncul untuk kelas `.enter` di `landing.css`: setiap langkah menunda 0,16 detik.
 * Gerak pembuka sengaja CSS, bukan Motion, supaya teks di layar pertama ikut terlihat di HTML awal
 * dan tidak menunggu fitur Motion yang baru diunduh setelah hidrasi. Bisa dipakai komponen server.
 */
export function enterStep(index: number): CSSProperties {
  return { "--step": index } as CSSProperties;
}

/** Menandai gambar diam yang sudah terunduh, supaya `.still` di `landing.css` memudarkannya masuk. */
export function markLoaded(image: HTMLImageElement | null) {
  // Gambar dari HTML awal bisa selesai terunduh sebelum React terpasang, jadi `onLoad` saja tidak cukup.
  if (image?.complete) image.dataset.loaded = "";
}
