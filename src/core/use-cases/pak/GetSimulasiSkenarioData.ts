import type {
  IPakQuery,
  PakPegawaiAnchorRow,
  PakPegawaiHeaderRow,
  PakPenetapanRow,
  PakPeriodeKpRow,
  PakPredikatOpsiRow,
} from "@/core/repositories/IPakQuery";
import type { ISkenarioProyeksiRepository } from "@/core/repositories/ISkenarioProyeksiRepository";
import type { SkenarioProyeksi } from "@/core/entities/SkenarioProyeksi";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface GetSimulasiSkenarioDataResult {
  header: PakPegawaiHeaderRow | null;
  anchor: PakPegawaiAnchorRow | null;
  penetapanTerbaru: PakPenetapanRow | null;
  predikat: PakPredikatOpsiRow[];
  savedSkenario: SkenarioProyeksi[];
  /** AK bulanan 3 tahun berjalan (tahunMulai..+2), urut tahun/bulan. */
  akBulanan: Array<{ tahun: number; bulan: number; akFinal: number }>;
  periodeAktif: PakPeriodeKpRow[];
}

export interface GetSimulasiSkenarioDataInput {
  pegawaiId: string;
  /** Tahun pertama jendela AK bulanan (biasanya tahun berjalan - 2). */
  tahunMulai: number;
}

/** Bundle data halaman simulasi skenario proyeksi PAK satu pegawai. */
export class GetSimulasiSkenarioData {
  constructor(
    private readonly query: IPakQuery,
    private readonly skenarioRepo: ISkenarioProyeksiRepository
  ) {}

  async execute(
    input: GetSimulasiSkenarioDataInput
  ): Promise<Result<GetSimulasiSkenarioDataResult, DomainError>> {
    const [header, anchor, penetapanTerbaru, predikat, savedSkenario, akTahun, periodeAktif] =
      await Promise.all([
        this.query.findPegawaiHeader(input.pegawaiId),
        this.query.findPegawaiAnchor(input.pegawaiId),
        this.query.findPenetapanTerbaru(input.pegawaiId),
        this.query.listPredikatOptions(),
        this.skenarioRepo.findByPegawai(input.pegawaiId),
        Promise.all(
          [0, 1, 2].map((offset) =>
            this.query.findAkBulananTahun(input.pegawaiId, input.tahunMulai + offset)
          )
        ),
        this.query.findPeriodeKpAktif(),
      ]);

    const akBulanan = akTahun.flatMap((rows, offset) =>
      rows.map((r) => ({
        tahun: input.tahunMulai + offset,
        bulan: r.bulan,
        akFinal: r.akFinal,
      }))
    );

    return ok({
      header,
      anchor,
      penetapanTerbaru,
      predikat,
      savedSkenario,
      akBulanan,
      periodeAktif,
    });
  }
}
