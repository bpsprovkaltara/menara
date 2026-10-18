import {
  AuthorizationError,
  ConflictError,
  type DomainError,
} from "@/core/errors/domain-error";
import type { TulisPadaTiketTerbuka } from "@/core/repositories/ITiketStore";
import { bolehMembalasTiket } from "@/core/services/tiket-transisi";
import { err, ok, type Result } from "@/shared-kernel/result";
import { jamSekarang, type DepsTiket } from "./deps";
import { muatTiketBerizin } from "./muat-tiket-berizin";

export class BalasTiket {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    tiketId: string;
    isi: string;
  }): Promise<Result<{ id: string }, DomainError>> {
    const berizin = await muatTiketBerizin(this.deps, input.userId, input.tiketId);
    if (!berizin.ok) return berizin;
    const { tiket, pembaca, peranSaya } = berizin.value;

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
      penulisPegawaiId: pembaca.pegawaiId as string, // dijamin non-null oleh muatTiketBerizin
      entri: { jenis: "PESAN", isi: input.isi },
      set,
      pada: jamSekarang(this.deps),
    });
    return hasil ? ok({ id: hasil.entriId }) : ditutup();
  }
}
