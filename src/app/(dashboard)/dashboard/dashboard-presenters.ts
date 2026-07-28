import type { AktivitasItem } from "@/core/use-cases/dashboard/AktivitasTerakhir";

const SATKER_PREFIX = /^BPS (?:Provinsi Kalimantan Utara|Kabupaten |Kota )/i;

const KATA_KERJA_AKTIVITAS: Record<string, string> = {
  Ditambahkan: "menambahkan",
  Diubah: "mengubah",
  Dihapus: "menghapus",
  "Status diubah": "mengubah status",
};

export function labelSingkatSatker(nama: string): string {
  if (/^BPS Provinsi Kalimantan Utara$/i.test(nama)) return "Provinsi";
  return nama.replace(SATKER_PREFIX, "");
}

export function buatKalimatAktivitas(item: AktivitasItem): string {
  const kataKerja = KATA_KERJA_AKTIVITAS[item.aksi] ?? item.aksi.toLowerCase();
  return `${item.nama} ${kataKerja} ${item.entitas}`;
}
