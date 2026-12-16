/**
 * Modul: penyusun payload PATCH Wilayah + Jabatan kepala.
 * Tanggung jawab: menolak pengosongan di sisi klien, sebelum request berangkat.
 *
 * Boundary `updateUnitKerjaSchema` sengaja tidak menerima `null` untuk kedua
 * isian: setiap baris `unit_kerja` adalah satker dengan metadata lengkap
 * (ADR 0014). Panel karena itu tidak boleh menawarkan pengosongan — tanpa
 * penjaga ini, mengosongkan Wilayah atau membiarkan jabatan kepala belum
 * dipilih mengirim `null` dan kembali sebagai 400 tanpa penjelasan berguna.
 */

/** Nilai `<option>` untuk "belum dipilih" pada SelectInput jabatan kepala. */
export const JABATAN_KEPALA_KOSONG = "";

export type PayloadJabatanKepala = {
  wilayah: string;
  jabatanKepalaId: string;
  /** Opsional: `null` mengosongkan. */
  kotaPenetapan: string | null;
};

/** `field` menunjuk isian yang harus diperbaiki, supaya pesan tampil di tempatnya. */
export type HasilPayloadJabatanKepala =
  | { ok: true; payload: PayloadJabatanKepala }
  | { ok: false; field: "wilayah" | "jabatanKepala"; pesan: string };

export function susunPayloadJabatanKepala(
  wilayahIsian: string,
  jabatanDipilih: string,
  kotaPenetapanIsian: string
): HasilPayloadJabatanKepala {
  const wilayah = wilayahIsian.trim();
  if (wilayah === "") {
    return {
      ok: false,
      field: "wilayah",
      pesan: "Wilayah wajib diisi, persis seperti kolom Wilayah di SIMPEG.",
    };
  }
  if (jabatanDipilih === JABATAN_KEPALA_KOSONG) {
    return { ok: false, field: "jabatanKepala", pesan: "Pilih jabatan kepala unit ini." };
  }
  return {
    ok: true,
    payload: { wilayah, jabatanKepalaId: jabatanDipilih, kotaPenetapan: kotaPenetapanIsian.trim() || null },
  };
}
