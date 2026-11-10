import * as XLSX from "@e965/xlsx";

const EMPLOYEE_HEADERS = [
  "NIP BPS",
  "NIP",
  "Nama",
  "Kode.Org",
  "Jabatan",
  "Jabatan Penugasan",
  "Wilayah",
  "TMT Jab.",
  "Gol.Akhir",
  "TMT Gol.",
  "Status",
  "Pend.(SK)",
  "Tgl.Ijazah",
  "TMT CPNS",
  "Tempat Lahir",
  "Tgl.Lahir",
  "JK",
  "Agama",
  "Username",
] as const;

const EXAMPLE_ROW = [
  "340099999",
  "199001012020121001",
  "Contoh Pegawai",
  "92000",
  "Statistisi Ahli Pertama BPS Provinsi",
  "",
  "Prov. Kalimantan Utara",
  "01-01-2024",
  "III/a",
  "01-01-2024",
  "PNS",
  "D-IV Statistik",
  "01-09-2019",
  "01-12-2020",
  "Tarakan",
  "01-01-1990",
  "LK",
  "Islam",
  "contoh.pegawai",
] as const;

const INSTRUCTIONS = [
  ["Template Sinkronisasi Pegawai Menara"],
  ["Kolom wajib", "NIP, Nama, Jabatan, Wilayah, Gol.Akhir. Pegawai baru juga wajib TMT CPNS."],
  ["Format tanggal", "Gunakan DD-MM-YYYY atau YYYY-MM-DD."],
  ["Sel kosong", "Tidak menghapus nilai yang sudah ada di Menara."],
  ["SAFE_MERGE", "Hanya membuat atau memperbarui pegawai yang ada di file."],
  ["FULL_SNAPSHOT", "SUPER_ADMIN: pegawai aktif/cuti yang hilang dihapus lunak, akun aktif dinonaktifkan setelah konfirmasi."],
  ["Wilayah valid", "Prov. Kalimantan Utara; Kab. Malinau; Kab. Bulungan; Kab. Tana Tidung; Kab. Nunukan; Kota Tarakan"],
  ["Contoh", "Contoh fiktif tersedia di sheet Contoh dan tidak ikut diimpor."],
];

export function buildPegawaiSyncTemplate(): Buffer {
  const workbook = XLSX.utils.book_new();
  const employeeSheet = XLSX.utils.aoa_to_sheet([
    [...EMPLOYEE_HEADERS],
  ]);
  const exampleSheet = XLSX.utils.aoa_to_sheet([
    [...EMPLOYEE_HEADERS],
    [...EXAMPLE_ROW],
  ]);
  const instructionSheet = XLSX.utils.aoa_to_sheet(INSTRUCTIONS);
  employeeSheet["!cols"] = EMPLOYEE_HEADERS.map((header) => ({
    wch: Math.max(14, header.length + 2),
  }));
  instructionSheet["!cols"] = [{ wch: 22 }, { wch: 100 }];
  XLSX.utils.book_append_sheet(workbook, employeeSheet, "Pegawai");
  XLSX.utils.book_append_sheet(workbook, instructionSheet, "Petunjuk");
  XLSX.utils.book_append_sheet(workbook, exampleSheet, "Contoh");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
