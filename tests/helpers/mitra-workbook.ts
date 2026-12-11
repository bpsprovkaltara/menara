import * as XLSX from "@e965/xlsx";

/** Kolom ekspor sistem mitra; semua isi sintetis. Kolom pribadi harus tidak pernah keluar dari parser. */
export const KOLOM_EKSPOR = [
  "No",
  "Nama Lengkap",
  "Posisi",
  "SOBAT ID",
  "Alamat",
  "No HP",
  "Email",
  "Tanggal Lahir",
  "Status NIK",
  "Status Seleksi",
] as const;

/** Nilai yang tidak boleh muncul di hasil pratinjau mana pun. */
export const PRIBADI_SINTETIS = ["Jl. Contoh 1 Kota Uji", "081200000001", "uji.satu@contoh.test", "1990-01-01", "NIK-OK"];

export function barisMitra(
  nama: string,
  posisi: string,
  sobatId: string | number,
  status: string,
  no = 1,
): Array<string | number> {
  return [no, nama, posisi, sobatId, PRIBADI_SINTETIS[0], PRIBADI_SINTETIS[1], PRIBADI_SINTETIS[2], PRIBADI_SINTETIS[3], PRIBADI_SINTETIS[4], status];
}

/** Buku kerja .xlsx dari matriks sel, satu lembar per entri. */
export function bukuKerja(...lembar: Array<Array<Array<string | number | null>>>): Buffer {
  const wb = XLSX.utils.book_new();
  lembar.forEach((aoa, i) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), `Lembar${i + 1}`));
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}
