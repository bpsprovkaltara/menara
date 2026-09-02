/**
 * Modul: Form shared — tim kerja
 * Tanggung jawab: Default form + `buildPayload` murni (bisa di-unit-test).
 * Create: nama wajib; fungsiTimId kosong di-drop; cakupan + slot ikut.
 * Edit: tanpa fungsiTimId (immutable).
 */

import type { JenisSatker } from "@/generated/prisma/client";

export interface TimKerjaFormValues {
  nama: string;
  fungsiTimId: string; // "" = null
  deskripsi: string;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanPenugasanIds: string[];
  tglMulai: string;
  tglSelesai: string;
}

export const EMPTY: TimKerjaFormValues = {
  nama: "",
  fungsiTimId: "",
  deskripsi: "",
  berlakuPadaJenisSatker: [],
  jabatanPenugasanIds: [],
  tglMulai: "",
  tglSelesai: "",
};

export const JENIS_SATKER_OPTIONS: { value: JenisSatker; label: string }[] = [
  { value: "PROVINSI", label: "Provinsi" },
  { value: "KABUPATEN", label: "Kabupaten" },
  { value: "KOTA", label: "Kota" },
];

export interface TimKerjaFormOptions {
  unitKerja: Array<{ id: string; nama: string }>;
  fungsi: Array<{ id: string; kode: string; nama: string }>;
  jabatanPenugasan: Array<{ id: string; kode: string; nama: string }>;
}

export type TimKerjaCreatePayload = {
  nama: string;
  fungsiTimId?: string;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanPenugasanIds: string[];
  deskripsi?: string;
  tglMulai?: string;
  tglSelesai?: string;
};

export type TimKerjaUpdatePayload = {
  nama: string;
  deskripsi?: string | null;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanPenugasanIds: string[];
  tglMulai?: string | null;
  tglSelesai?: string | null;
};

export interface TimFormRow {
  id: string;
  nama: string;
  fungsiTimId: string | null;
  deskripsi: string | null;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanPenugasanIds: string[];
  tglMulai: string;
  tglSelesai: string;
}

function optionalText(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

export function buildPayload(
  values: TimKerjaFormValues,
  isEdit: boolean,
): TimKerjaCreatePayload | TimKerjaUpdatePayload {
  const nama = values.nama.trim();
  const deskripsi = optionalText(values.deskripsi);
  const tglMulai = optionalText(values.tglMulai);
  const tglSelesai = optionalText(values.tglSelesai);

  if (isEdit) {
    // Edit: tanggal/deskripsi selalu `string | null` — omit membiarkan nilai lama.
    return {
      nama,
      deskripsi: deskripsi ?? null,
      berlakuPadaJenisSatker: values.berlakuPadaJenisSatker,
      jabatanPenugasanIds: values.jabatanPenugasanIds,
      tglMulai: tglMulai ?? null,
      tglSelesai: tglSelesai ?? null,
    };
  }

  const payload: TimKerjaCreatePayload = {
    nama,
    berlakuPadaJenisSatker: values.berlakuPadaJenisSatker,
    jabatanPenugasanIds: values.jabatanPenugasanIds,
  };
  const fungsiTimId = optionalText(values.fungsiTimId);
  if (fungsiTimId) payload.fungsiTimId = fungsiTimId;
  if (deskripsi) payload.deskripsi = deskripsi;
  if (tglMulai) payload.tglMulai = tglMulai;
  if (tglSelesai) payload.tglSelesai = tglSelesai;
  return payload;
}
