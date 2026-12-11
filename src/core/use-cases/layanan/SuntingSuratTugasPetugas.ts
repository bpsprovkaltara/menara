import { ConflictError, type DomainError } from "@/core/errors/domain-error";
import type { IsianPetugas } from "@/core/services/surat-tugas";
import { err, ok, type Result } from "@/shared-kernel/result";
import { jamSekarang, type DepsTiket } from "./deps";
import { muatSuratTugasPetugas } from "./muat-surat-tugas-petugas";
import { susunSuratTugas } from "./susun-surat-tugas";
import { tentukanPenandatangan } from "./tentukan-penandatangan";

/** Petugas menyunting semua isian selagi DIPROSES dan belum dikunci (spec surat tugas §8.2). */
export class SuntingSuratTugasPetugas {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    tiketId: string;
    isian: IsianPetugas;
  }): Promise<Result<{ id: string }, DomainError>> {
    const dimuat = await muatSuratTugasPetugas(this.deps, input.userId, input.tiketId);
    if (!dimuat.ok) return dimuat;
    const { berizin, surat } = dimuat.value;
    const terkunci = () =>
      err(new ConflictError("Naskah sudah dikunci; buka kunci untuk mengubah", { alasan: "SURAT_TUGAS_TERKUNCI" }));
    if (surat.siapTtdPada) return terkunci();

    const { isian } = input;
    const { pembaca } = this.deps;
    // Pilihan penandatangan diperiksa sekarang supaya galatnya muncul saat menyimpan, bukan saat mengunci.
    let penandatanganPegawaiId = isian.penandatanganPegawaiId;
    let penandatanganSebutan = isian.penandatanganSebutan;
    if (penandatanganPegawaiId) {
      const satker = await pembaca.muatSatkerNaskah(berizin.tiket.satkerId);
      if (!satker) return err(new ConflictError("Satker tiket tidak ditemukan", { alasan: "SATKER_TIDAK_ADA" }));
      const ttd = await tentukanPenandatangan(pembaca, satker, penandatanganPegawaiId, penandatanganSebutan);
      if (!ttd.ok) return ttd;
      // Kepala dipilih eksplisit sama dengan bawaan: simpan sebagai bawaan agar mengikuti kepala.
      if (ttd.value.pegawaiId === satker.kepalaId) {
        penandatanganPegawaiId = null;
        penandatanganSebutan = null;
      }
    }

    const susunan = await susunSuratTugas(pembaca, isian);
    if (!susunan.ok) return susunan;

    const tersimpan = await this.deps.tiket.ubahSuratTugasPetugas({
      tiketId: berizin.tiket.id,
      judul: susunan.value.judul,
      data: susunan.value.data,
      petugas: {
        menimbang: isian.menimbang,
        mengingat: isian.mengingat,
        nomor: isian.nomor,
        tanggalSurat: isian.tanggalSurat,
        penandatanganPegawaiId,
        penandatanganSebutan,
      },
      pada: jamSekarang(this.deps),
      audit: {
        actorUserId: input.userId,
        action: "UPDATE",
        before: null,
        after: { jenisPermintaan: "SURAT_TUGAS", oleh: "PETUGAS" },
      },
    });
    return tersimpan ? ok({ id: berizin.tiket.id }) : terkunci();
  }
}
