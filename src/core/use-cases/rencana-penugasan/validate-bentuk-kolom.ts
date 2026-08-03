import { JenisRencana } from "@/generated/prisma/client";

/**
 * Bentuk kolom per `jenis` rencana (lihat CHECK `rencana_bentuk_kolom` di
 * migrasi). `jenis` adalah label, bukan kontrak bisnis — ini HANYA menjamin
 * kolom mana yang boleh/harus null dan berapa `jumlah`-nya, bukan aturan
 * seperti "satker harus sama".
 */
export function validateBentukKolom(input: {
  jenis: JenisRencana;
  pegawaiId: string | null;
  formasiJabatanId: string | null;
  jumlah: number;
}): string | null {
  const { jenis, pegawaiId, formasiJabatanId, jumlah } = input;

  switch (jenis) {
    case JenisRencana.PROMOSI:
    case JenisRencana.MUTASI:
      if (!pegawaiId || !formasiJabatanId) {
        return `${jenis} wajib mengisi pegawai dan formasi jabatan.`;
      }
      if (jumlah !== 1) {
        return `${jenis} harus memiliki jumlah = 1.`;
      }
      return null;
    case JenisRencana.PEGAWAI_BARU:
      if (pegawaiId) {
        return "PEGAWAI_BARU tidak boleh menautkan pegawai.";
      }
      if (!formasiJabatanId) {
        return "PEGAWAI_BARU wajib mengisi formasi jabatan.";
      }
      if (jumlah < 1) {
        return "PEGAWAI_BARU harus memiliki jumlah >= 1.";
      }
      return null;
    case JenisRencana.KELUAR:
      if (!pegawaiId) {
        return "KELUAR wajib mengisi pegawai.";
      }
      if (formasiJabatanId) {
        return "KELUAR tidak boleh menautkan formasi jabatan.";
      }
      if (jumlah !== 1) {
        return "KELUAR harus memiliki jumlah = 1.";
      }
      return null;
    default:
      return "Jenis rencana tidak dikenal.";
  }
}
