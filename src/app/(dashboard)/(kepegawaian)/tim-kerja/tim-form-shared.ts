/**
 * Modul: Form shared — tim kerja
 * Tanggung jawab: Default form + `buildPayload` murni (bisa di-unit-test).
 * Create: unitKerjaId + fungsiTimId + nama? + deskripsi?. Edit: hanya
 * nama?/deskripsi? (unit/fungsi tidak dapat diubah, spec §5.3).
 */

export interface TimKerjaFormValues {
  unitKerjaId: string;
  fungsiTimId: string;
  nama: string;
  deskripsi: string;
}

export const EMPTY: TimKerjaFormValues = {
  unitKerjaId: "",
  fungsiTimId: "",
  nama: "",
  deskripsi: "",
};

export interface TimKerjaFormOptions {
  unitKerja: Array<{ id: string; nama: string }>;
  fungsi: Array<{ id: string; kode: string; nama: string }>;
}

export type TimKerjaCreatePayload = {
  unitKerjaId: string;
  fungsiTimId: string;
  nama?: string;
  deskripsi?: string;
};

export type TimKerjaUpdatePayload = {
  nama?: string;
  deskripsi?: string;
};

export function buildPayload(
  values: TimKerjaFormValues,
  isEdit: boolean,
): TimKerjaCreatePayload | TimKerjaUpdatePayload {
  const nama = values.nama.trim();
  const deskripsi = values.deskripsi.trim();
  if (isEdit) {
    const payload: TimKerjaUpdatePayload = {};
    if (nama) payload.nama = nama;
    if (deskripsi) payload.deskripsi = deskripsi;
    return payload;
  }
  const payload: TimKerjaCreatePayload = {
    unitKerjaId: values.unitKerjaId,
    fungsiTimId: values.fungsiTimId,
  };
  if (nama) payload.nama = nama;
  if (deskripsi) payload.deskripsi = deskripsi;
  return payload;
}
