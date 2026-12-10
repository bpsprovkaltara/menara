import type { IsianSuratTugas } from "@/core/services/surat-tugas";

export const PEG_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const PEG_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

/** Isian sah data sintetis; `ubah` menimpa bidang yang sedang diuji. */
export function isianSurat(ubah: Partial<IsianSuratTugas> = {}): IsianSuratTugas {
  return {
    kegiatan: "Pelatihan Petugas Uji",
    lokasi: "Tarakan",
    tanggalMulai: "2026-12-03",
    tanggalSelesai: "2026-12-05",
    untuk: "Sebagai peserta Pelatihan Petugas Uji",
    rujukanPengirim: null,
    rujukanNomor: null,
    rujukanTanggal: null,
    penerima: [{ jenis: "PEGAWAI", pegawaiId: PEG_A }],
    ...ubah,
  };
}
