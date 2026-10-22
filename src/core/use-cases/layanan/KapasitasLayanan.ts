import type { PembacaTiketTermuat } from "@/core/repositories/IPembacaTiketQuery";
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
import type { PortLayanan } from "./deps";

export type AlasanGerbangTertutup = AlasanAntreanTertutup | "SATKER_TIDAK_TERDATA";

export interface KapasitasPembaca {
  pembaca: PembacaTiketTermuat;
  /** Gerbang satker pembaca; `null` bila tanpa pegawai atau satker tidak terdata. */
  gerbang: GerbangAntrean | null;
  alasanTertutup: AlasanGerbangTertutup | null;
  berkapasitas: PembacaTiketBerkapasitas;
  kriteria: KriteriaAksesTiket | null;
  /** Sumber tunggal aturan akses antrean (spec §7.2). */
  bolehAntrean: boolean;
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
  const kriteria = kriteriaAksesTiket(berkapasitas);
  return {
    pembaca,
    gerbang,
    alasanTertutup,
    berkapasitas,
    kriteria,
    bolehAntrean:
      kriteria !== null &&
      !kriteria.tertutup &&
      (kriteria.adminProvinsi || kriteria.petugasDiSatkerId !== null),
  };
}

export interface KapasitasLayananHasil {
  punyaPegawai: boolean;
  gerbang: GerbangAntrean | null;
  alasanTertutup: AlasanGerbangTertutup | null;
  bolehAntrean: boolean;
  /** Punya pegawai dan gerbang satkernya terbuka. */
  bolehAjukan: boolean;
  /** ADMIN provinsi aktif yang tidak tertutup; untuk teks bantuan antrean (D23). */
  adminProvinsi: boolean;
}

export class KapasitasLayanan {
  constructor(private readonly port: PortLayanan) {}

  async execute(input: {
    userId: string;
  }): Promise<Result<KapasitasLayananHasil, DomainError>> {
    const k = await muatKapasitas(this.port, input.userId);
    const punyaPegawai = k.pembaca.pegawaiId !== null;
    return ok({
      punyaPegawai,
      gerbang: k.gerbang,
      alasanTertutup: k.alasanTertutup,
      bolehAntrean: k.bolehAntrean,
      bolehAjukan: punyaPegawai && k.alasanTertutup === null,
      adminProvinsi: k.kriteria !== null && !k.kriteria.tertutup && k.kriteria.adminProvinsi,
    });
  }
}
