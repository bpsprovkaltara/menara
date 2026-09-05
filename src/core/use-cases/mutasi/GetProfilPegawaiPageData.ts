import type {
  IMutasiPageQuery,
  ProfilPegawaiListFilter,
  ProfilPegawaiListRow,
} from "@/core/repositories/IMutasiPageQuery";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ProfilPegawaiPageData {
  rows: ProfilPegawaiListRow[];
  total: number;
  totalProfil: number;
  totalPegawai: number;
}

/** Data halaman daftar "Profil & Penilaian per Pegawai". */
export class GetProfilPegawaiPageData {
  constructor(private readonly query: IMutasiPageQuery) {}

  async execute(
    filter: ProfilPegawaiListFilter
  ): Promise<Result<ProfilPegawaiPageData, DomainError>> {
    const [{ rows, total }, stats] = await Promise.all([
      this.query.findProfilPegawaiPage(filter),
      this.query.countProfilStats(),
    ]);
    return ok({ rows, total, ...stats });
  }
}
