// Opsi filter status dipakai halaman (build FilterChips items) — dipindahkan
// dari status-chips.tsx saat chip card dekoratif diganti FilterChips generik.
export const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Semua Status" },
  { value: "DRAFT", label: "Draft" },
  { value: "SIAP_VERIFIKASI", label: "Siap Verifikasi" },
  { value: "SIAP_USUL", label: "Siap Usul" },
  { value: "DIUSULKAN", label: "Diusulkan" },
  { value: "DITOLAK", label: "Ditolak" },
];
