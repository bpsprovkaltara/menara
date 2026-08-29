import type { StatusKesehatanData } from "@/core/use-cases/pegawai/KesehatanDataPegawai";

// Opsi status dipakai bersama oleh page (pickStatus) dan filter bar
// (select "Status"), jadi ditaruh di satu tempat.
export const STATUS_OPTIONS: Array<{ value: StatusKesehatanData; label: string }> = [
  { value: "SIAP", label: "Siap" },
  { value: "PERLU_DATA", label: "Perlu Data" },
  { value: "PERLU_AKSI", label: "Perlu Aksi" },
];
