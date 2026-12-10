import { ValidationError, type DomainError } from "@/core/errors/domain-error";
import type { IPembacaTiketQuery } from "@/core/repositories/IPembacaTiketQuery";
import {
  BATAS_SURAT_TUGAS as B,
  judulSuratTugas,
  periksaSuratTugas,
  type IsianSuratTugas,
  type SuratTugasDiubah,
} from "@/core/services/surat-tugas";
import { err, ok, type Result } from "@/shared-kernel/result";

/** Dipakai buat dan ubah: aturan lintas bidang, lalu data pegawai diambil dari server. */
export async function susunSuratTugas(
  pembaca: IPembacaTiketQuery,
  isian: IsianSuratTugas,
): Promise<Result<{ judul: string; data: SuratTugasDiubah }, DomainError>> {
  const galat = periksaSuratTugas(isian);
  if (galat) return err(new ValidationError(galat.pesan, { bidang: galat.bidang }));

  const ids = isian.penerima.flatMap((p) => (p.jenis === "PEGAWAI" ? [p.pegawaiId] : []));
  const pegawai = new Map(
    (ids.length ? await pembaca.muatPegawaiAktif(ids) : []).map((p) => [p.pegawaiId, p]),
  );
  if (pegawai.size !== ids.length) {
    return err(
      new ValidationError("Ada pegawai yang tidak ditemukan atau tidak aktif.", {
        alasan: "PEGAWAI_TIDAK_AKTIF",
      }),
    );
  }

  // Nilai dari data pegawai dipotong sesuai lebar kolom (golongan masih teks mentah impor).
  const penerima = isian.penerima.map((p) => {
    if (p.jenis === "MITRA") {
      return { jenis: p.jenis, pegawaiId: null, nama: p.nama, nomorInduk: p.sobatId, golongan: null, jabatan: p.posisi };
    }
    const data = pegawai.get(p.pegawaiId)!;
    return {
      jenis: p.jenis,
      pegawaiId: p.pegawaiId,
      nama: data.nama.slice(0, B.namaMaks),
      nomorInduk: data.nip.slice(0, B.nomorIndukMaks),
      golongan: data.golongan.slice(0, B.golonganMaks),
      jabatan: `${data.jabatan} ${data.unitKerjaNama}`.slice(0, B.jabatanMaks),
    };
  });
  return ok({ judul: judulSuratTugas(isian.kegiatan), data: { ...isian, penerima } });
}
