import { ConflictError, ValidationError, type DomainError } from "@/core/errors/domain-error";
import { teksNaskahSiap, type PenerimaSuratTugas } from "@/core/services/surat-tugas";
import { err, ok, type Result } from "@/shared-kernel/result";
import { snapshotPegawai } from "./susun-surat-tugas";
import { jamSekarang, type DepsTiket } from "./deps";
import { muatSuratTugasPetugas } from "./muat-surat-tugas-petugas";
import { tentukanPenandatangan } from "./tentukan-penandatangan";

/** "Siapkan untuk tanda tangan": mengunci dan membekukan data orang dan penandatangan (spec surat tugas §8.3). */
export class SiapkanSuratTugas {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: { userId: string; tiketId: string }): Promise<Result<{ id: string }, DomainError>> {
    const dimuat = await muatSuratTugasPetugas(this.deps, input.userId, input.tiketId);
    if (!dimuat.ok) return dimuat;
    const { berizin, surat } = dimuat.value;
    const { tiket, pegawaiId } = berizin;
    const dikunci = () =>
      err(new ConflictError("Naskah sudah dikunci", { alasan: "SURAT_TUGAS_TERKUNCI" }));
    if (surat.siapTtdPada) return dikunci();

    const kurang = (pesan: string, alasan: string) => err(new ValidationError(pesan, { alasan }));
    const nomor = surat.nomor?.trim();
    if (!nomor) return kurang("Nomor surat wajib diisi sebelum dikunci.", "NOMOR_WAJIB");
    if (!surat.tanggalSurat) return kurang("Tanggal surat wajib diisi sebelum dikunci.", "TANGGAL_SURAT_WAJIB");

    const satker = await this.deps.pembaca.muatSatkerNaskah(tiket.satkerId);
    if (!satker?.kotaPenetapan) {
      return kurang("Kota penetapan satker belum diisi; minta admin mengisinya di data unit kerja.", "KOTA_PENETAPAN_KOSONG");
    }
    const ttd = await tentukanPenandatangan(
      this.deps.pembaca,
      satker,
      surat.penandatanganPegawaiId,
      surat.penandatanganSebutan,
    );
    if (!ttd.ok) return ttd;

    // Data pegawai dibaca ulang dari sumbernya: pegawai yang tak lagi aktif menggagalkan kunci,
    // bukan mencetak data basi ke surat.
    const idPegawai = surat.penerima.flatMap((p) => (p.jenis === "PEGAWAI" ? [p.pegawaiId!] : []));
    const terbaru = new Map(
      (idPegawai.length ? await this.deps.pembaca.muatPegawaiAktif(idPegawai) : []).map((p) => [p.pegawaiId, p]),
    );
    if (terbaru.size !== new Set(idPegawai).size) {
      return kurang("Ada pegawai yang tidak lagi aktif; sunting daftar orang yang ditugaskan.", "PEGAWAI_TIDAK_AKTIF");
    }
    const penerima: PenerimaSuratTugas[] = surat.penerima.map((p) => {
      const d = p.jenis === "PEGAWAI" ? terbaru.get(p.pegawaiId!) : undefined;
      return d ? { ...p, ...snapshotPegawai(d) } : p;
    });

    const tersimpan = await this.deps.tiket.kunciSuratTugas({
      tiketId: tiket.id,
      penulisPegawaiId: pegawaiId,
      penerima,
      nomorDibaca: surat.nomor,
      tanggalSuratDibaca: surat.tanggalSurat,
      penandatanganPegawaiId: ttd.value.pegawaiId,
      penandatanganSebutan: ttd.value.sebutan,
      penandatanganNama: ttd.value.nama,
      entri: teksNaskahSiap(nomor),
      pada: jamSekarang(this.deps),
      audit: {
        actorUserId: input.userId,
        action: "UPDATE",
        before: { siapTtd: false },
        after: { jenisPermintaan: "SURAT_TUGAS", siapTtd: true },
      },
    });
    return tersimpan ? ok({ id: tiket.id }) : dikunci();
  }
}
