"use client";

import { useSyncExternalStore } from "react";
import type { PegawaiTerpilih } from "@/presentation/lib/salin-pegawai";

/**
 * Pilihan pegawai di halaman daftar. Disimpan di memori modul (bukan state
 * komponen) supaya bertahan saat pengguna mencari, ganti filter, atau pindah
 * halaman: pilih "Sari", cari "Budi", pilih lagi, lalu salin keduanya.
 * Sengaja tidak ditulis ke storage browser: isinya data pegawai, dan cukup
 * hilang saat tab dimuat ulang.
 *
 * Urutan = urutan dipilih, supaya pengguna bisa mengatur urutan di naskah.
 */
let terpilih: readonly PegawaiTerpilih[] = [];
const pendengar = new Set<() => void>();
const KOSONG: readonly PegawaiTerpilih[] = [];

function ubah(next: readonly PegawaiTerpilih[]) {
  terpilih = next;
  for (const dengar of pendengar) dengar();
}

function subscribe(dengar: () => void) {
  pendengar.add(dengar);
  return () => pendengar.delete(dengar);
}

export function daftarTerpilih(): readonly PegawaiTerpilih[] {
  return terpilih;
}

export function usePegawaiTerpilih(): readonly PegawaiTerpilih[] {
  return useSyncExternalStore(subscribe, daftarTerpilih, () => KOSONG);
}

export function pilihPegawai(rows: readonly PegawaiTerpilih[]) {
  const ada = new Set(terpilih.map((p) => p.id));
  const baru = rows.filter((p) => !ada.has(p.id));
  if (baru.length) ubah([...terpilih, ...baru]);
}

export function lepasPegawai(ids: readonly string[]) {
  const lepas = new Set(ids);
  const sisa = terpilih.filter((p) => !lepas.has(p.id));
  if (sisa.length !== terpilih.length) ubah(sisa);
}

export function kosongkanPilihan() {
  if (terpilih.length) ubah([]);
}
