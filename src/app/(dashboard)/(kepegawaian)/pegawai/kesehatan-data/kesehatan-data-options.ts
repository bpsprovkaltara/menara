import type {
  ModulKesehatanData,
  StatusKesehatanData,
} from "@/core/use-cases/pegawai/KesehatanDataPegawai";

// Opsi modul & status dipakai bersama oleh page (pickModul/pickStatus) dan
// filter bar (select "Modul"/"Status"), jadi ditaruh di satu tempat.
export const MODUL_OPTIONS: Array<{ value: ModulKesehatanData; label: string }> = [
  { value: "MASTER", label: "Master" },
  { value: "ABK", label: "ABK" },
  { value: "PAK", label: "PAK" },
  { value: "MUTASI_TB", label: "Mutasi/TB" },
  { value: "AKUN", label: "Akun" },
];
export const STATUS_OPTIONS: Array<{ value: StatusKesehatanData; label: string }> = [
  { value: "SIAP", label: "Siap" },
  { value: "PERLU_DATA", label: "Perlu Data" },
  { value: "PERLU_AKSI", label: "Perlu Aksi" },
];
