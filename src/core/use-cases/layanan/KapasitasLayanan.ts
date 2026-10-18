import type { IGerbangLayananQuery } from "@/core/repositories/IGerbangLayananQuery";
import type {
  IPembacaTiketQuery,
  PembacaTiketTermuat,
} from "@/core/repositories/IPembacaTiketQuery";
import type { DomainError } from "@/core/errors/domain-error";
import {
  kriteriaAksesTiket,
  petugasDiSatker,
  type KriteriaAksesTiket,
  type PembacaTiketBerkapasitas,
} from "@/core/services/akses-tiket";
import {
  gerbangAntrean,
  type AlasanAntreanTertutup,
  type GerbangAntrean,
} from "@/core/services/gerbang-layanan";
import { ok, type Result } from "@/shared-kernel/result";

export type AlasanGerbangTertutup = AlasanAntreanTertutup | "SATKER_TIDAK_TERDATA";

export interface PortLayanan {
  pembaca: IPembacaTiketQuery;
  gerbang: IGerbangLayananQuery;
}

export interface KapasitasPembaca {
  pembaca: PembacaTiketTermuat;
  /** Gerbang satker pembaca; `null` bila tanpa pegawai atau satker tidak terdata. */
  gerbang: GerbangAntrean | null;
  alasanTertutup: AlasanGerbangTertutup | null;
  berkapasitas: PembacaTiketBerkapasitas;
  kriteria: KriteriaAksesTiket | null;
}

/** Membaca ulang pembaca dan gerbang satkernya dari DB (spec §7.2). */
export async function muatKapasitas(
  port: PortLayanan,
  userId: string,
): Promise<KapasitasPembaca> {
  const pembaca = await port.pembaca.muatPembaca(userId);
  const konteks = pembaca.satkerId
    ? await port.gerbang.muatKonteks(pembaca.satkerId)
    : null;
  const gerbang = konteks ? gerbangAntrean(konteks) : null;
  const petugasDi = gerbang ? petugasDiSatker(pembaca, gerbang) : null;
  const berkapasitas: PembacaTiketBerkapasitas = {
    ...pembaca,
    petugasDiSatkerId: petugasDi,
  };
  let alasanTertutup: AlasanGerbangTertutup | null = null;
  if (pembaca.pegawaiId !== null) {
    if (!gerbang) alasanTertutup = "SATKER_TIDAK_TERDATA";
    else if (!gerbang.terbuka) alasanTertutup = gerbang.alasan;
  }
  return {
    pembaca,
    gerbang,
    alasanTertutup,
    berkapasitas,
    kriteria: kriteriaAksesTiket(berkapasitas),
  };
}

export interface KapasitasLayananHasil {
  punyaPegawai: boolean;
  gerbang: GerbangAntrean | null;
  alasanTertutup: AlasanGerbangTertutup | null;
  bolehAntrean: boolean;
}

export class KapasitasLayanan {
  constructor(private readonly port: PortLayanan) {}

  async execute(input: {
    userId: string;
  }): Promise<Result<KapasitasLayananHasil, DomainError>> {
    const k = await muatKapasitas(this.port, input.userId);
    const tertutup =
      k.pembaca.superAdmin || k.pembaca.kepalaSatker || k.pembaca.kepalaBagianUmum;
    return ok({
      punyaPegawai: k.pembaca.pegawaiId !== null,
      gerbang: k.gerbang,
      alasanTertutup: k.alasanTertutup,
      bolehAntrean:
        !tertutup &&
        (k.pembaca.adminProvinsi || k.berkapasitas.petugasDiSatkerId !== null),
    });
  }
}
