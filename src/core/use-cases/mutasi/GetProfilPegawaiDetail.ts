import { ModulPoin } from "@/generated/prisma/enums";
import type {
  IMutasiPageQuery,
  ParameterPoinLabel,
  PenilaianPeriodeRow,
  ProfilPegawaiDetail,
} from "@/core/repositories/IMutasiPageQuery";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ProfilPegawaiOptions {
  pasangan: string[];
  orangTua: string[];
  agenPerubahan: string[];
  ist: string[];
}

export interface ProfilPegawaiDetailPageData {
  pegawai: ProfilPegawaiDetail | null;
  mutasi: { rows: PenilaianPeriodeRow[]; total: number };
  tugasBelajar: { rows: PenilaianPeriodeRow[]; total: number };
  options: ProfilPegawaiOptions;
}

/** Data halaman detail mutasi satu pegawai: profil + dua daftar penilaian. */
export class GetProfilPegawaiDetail {
  constructor(private readonly query: IMutasiPageQuery) {}

  async execute(input: {
    pegawaiId: string;
    mutasiSkip: number;
    mutasiTake: number;
    tbSkip: number;
    tbTake: number;
  }): Promise<Result<ProfilPegawaiDetailPageData, DomainError>> {
    const [pegawai, mutasi, tugasBelajar, parameter] = await Promise.all([
      this.query.findProfilPegawaiDetail(input.pegawaiId),
      this.query.findPenilaianMutasiPaged(
        input.pegawaiId,
        input.mutasiSkip,
        input.mutasiTake
      ),
      this.query.findPenilaianTugasBelajarPaged(
        input.pegawaiId,
        input.tbSkip,
        input.tbTake
      ),
      this.query.listParameterPoinLabels(),
    ]);
    const labels = (
      modul: ModulPoin,
      kriteria: string
    ): string[] =>
      parameter
        .filter((p: ParameterPoinLabel) => p.modul === modul && p.kriteria === kriteria && p.label)
        .map((p) => p.label!);
    return ok({
      pegawai,
      mutasi,
      tugasBelajar,
      options: {
        pasangan: labels(ModulPoin.MUTASI, "Pasangan"),
        orangTua: labels(ModulPoin.MUTASI, "Orang Tua"),
        agenPerubahan: labels(ModulPoin.TBIB, "CA/CC"),
        ist: labels(ModulPoin.TBIB, "IST Propinsi/Kabupaten"),
      },
    });
  }
}
