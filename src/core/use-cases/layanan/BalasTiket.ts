import {
  AuthorizationError,
  ConflictError,
  type DomainError,
} from "@/core/errors/domain-error";
import type { LampiranBaru, TulisPadaTiketTerbuka } from "@/core/repositories/ITiketStore";
import { bolehMembalasTiket } from "@/core/services/tiket-transisi";
import { err, ok, type Result } from "@/shared-kernel/result";
import { jamSekarang, periksaPesan, type DepsTiket } from "./deps";
import { muatTiketBerizin } from "./muat-tiket-berizin";

export class BalasTiket {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    tiketId: string;
    isi: string | null;
    lampiran?: readonly LampiranBaru[];
  }): Promise<Result<{ id: string }, DomainError>> {
    const lampiran = input.lampiran ?? [];
    const pesanSalah = periksaPesan(input.isi, lampiran);
    if (pesanSalah) return err(pesanSalah);

    const berizin = await muatTiketBerizin(this.deps, input.userId, input.tiketId);
    if (!berizin.ok) return berizin;
    const { tiket, pegawaiId, peranSaya } = berizin.value;

    // ADMIN provinsi pada jalur SATKER hanya membaca.
    if (peranSaya === "PEMBACA") {
      return err(new AuthorizationError("Anda tidak dapat membalas tiket ini", { alasan: "AKTOR" }));
    }
    const ditutup = () =>
      err(new ConflictError("Tiket sudah ditutup", { alasan: "TIKET_DITUTUP" }));
    if (!bolehMembalasTiket(tiket.status)) return ditutup();

    const set: TulisPadaTiketTerbuka["set"] =
      peranSaya === "PEMILIK"
        ? { menungguPetugasSejak: "coalesce-now", aktivitasPemilikTerakhir: "now" }
        : { menungguPetugasSejak: null, aktivitasPetugasTerakhir: "now" };

    const hasil = await this.deps.tiket.tulisPadaTiketTerbuka({
      tiketId: tiket.id,
      penulisPegawaiId: pegawaiId,
      entri: { jenis: "PESAN", isi: input.isi },
      lampiran,
      set,
      beriTahuPemilik: peranSaya !== "PEMILIK",
      pada: jamSekarang(this.deps),
    });
    return hasil ? ok({ id: hasil.entriId }) : ditutup();
  }
}
