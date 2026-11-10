import * as XLSX from "@e965/xlsx";

export const abkConflictRoster = [
  { nip: "209901012099011071", nama: "Uji Konflik ABK", wilayah: "Kab. Nunukan" },
  { nip: "209901012099011072", nama: "Uji Ejaan ABK", wilayah: "Prov. Kalimantan Utara" },
  { nip: "209901012099011073", nama: "Uji Bendahara ABK", wilayah: "Kab. Bulungan" },
  { nip: "209901012099011074", nama: "Uji Belajar ABK", wilayah: "Kab. Nunukan" },
  { nip: "209901012099011075", nama: "Uji Pengelola Satu ABK", wilayah: "Prov. Kalimantan Utara" },
  { nip: "209901012099011076", nama: "Uji Pengelola Dua ABK", wilayah: "Prov. Kalimantan Utara" },
];

/** Six real-layout sheets: five header rows, continuation, duplicate positions,
 * copied annual header, manual existing values, outside position and JU MLAH. */
export function syntheticAbkConflictBuffer(): Buffer {
  const book = XLSX.utils.book_new();
  const position = (no: number, name: string, person = "", need = 1, note = "") =>
    [no, name, person, note, need, 99, -98, need, 99, -98, need + 1, 99, -98, need + 2, 99, -98];
  for (const code of ["6500", "6501", "6502", "6503", "6504", "6571"]) {
    const rows: unknown[][] = [
      ["Alokasi Pegawai Sintetis"], [code], ["2025", "2026", code === "6503" ? "2026" : "2027"],
      ["No", "Jabatan", "Definitif", "Keterangan", "Kebutuhan", "Existing", "Selisih"], [],
    ];
    if (code === "6500") rows.push(
      position(1, "Penata Laksana Barang Trampil"),
      position(2, "Arsiparis Ahli Terampil"),
      position(3, "Pengolah Data", "Uji Konflik ABK", 2),
      [null, null, "Uji Ejaan Workbook ABK"],
      position(4, "Pengolah Data", "", 4),
      position(5, "Pengelola Barang dan Jasa", "Uji Pengelola Satu ABK", 1),
      position(6, "Pengelola Barang dan Jasa", "Uji Pengelola Dua ABK", 1),
    );
    else if (code === "6502") rows.push(position(1, "Pengolah Data", "Uji Bendahara ABK", 1, "Bendahara"));
    else if (code === "6503") rows.push(position(1, "Statistisi Ahli Pertama", "", 13));
    else if (code === "6504") rows.push(position(1, "Pengolah Data"), position(2, "Tugas Belajar", "Uji Belajar ABK", 0));
    else rows.push(position(1, "Pengolah Data"));
    rows.push(["JU MLAH"], position(999, "Tidak Boleh Terbaca", "Bukan Pegawai"));
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), code);
  }
  book.Props = { CreatedDate: new Date("2025-01-01T00:00:00Z"), ModifiedDate: new Date("2025-01-01T00:00:00Z") };
  return XLSX.write(book, { type: "buffer", bookType: "xlsx" });
}
