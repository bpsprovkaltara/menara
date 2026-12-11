import { ConflictError, type DomainError } from "@/core/errors/domain-error";
import { TEKS_NASKAH_DIBUKA } from "@/core/services/surat-tugas";
import { err, ok, type Result } from "@/shared-kernel/result";
import { jamSekarang, type DepsTiket } from "./deps";
import { muatSuratTugasPetugas } from "./muat-surat-tugas-petugas";

/** Buka kunci: naskah kembali dapat dikoreksi (spec surat tugas §8.3). */
export class BukaKunciSuratTugas {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: { userId: string; tiketId: string }): Promise<Result<{ id: string }, DomainError>> {
    const dimuat = await muatSuratTugasPetugas(this.deps, input.userId, input.tiketId);
    if (!dimuat.ok) return dimuat;
    const { berizin, surat } = dimuat.value;
    const belum = () =>
      err(new ConflictError("Naskah belum dikunci", { alasan: "SURAT_TUGAS_TIDAK_TERKUNCI" }));
    if (!surat.siapTtdPada) return belum();

    const tersimpan = await this.deps.tiket.bukaKunciSuratTugas({
      tiketId: berizin.tiket.id,
      penulisPegawaiId: berizin.pegawaiId,
      entri: TEKS_NASKAH_DIBUKA,
      pada: jamSekarang(this.deps),
      audit: {
        actorUserId: input.userId,
        action: "UPDATE",
        before: { siapTtd: true },
        after: { jenisPermintaan: "SURAT_TUGAS", siapTtd: false },
      },
    });
    return tersimpan ? ok({ id: berizin.tiket.id }) : belum();
  }
}
