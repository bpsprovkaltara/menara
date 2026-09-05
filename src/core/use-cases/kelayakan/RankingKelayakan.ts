import type { ModulPoin } from "@/generated/prisma/enums";
import type { IKelayakanQuery } from "@/core/repositories/IKelayakanQuery";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface RankingBaris {
  rank: number;
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  unitKerja: string;
  totalPoin: number;
  /** jenisMutasi (MUTASI) atau jenjangTujuan (TBIB). */
  keterangan: string | null;
}

export interface RankingKelayakanResult {
  modul: ModulPoin;
  periode: string;
  baris: RankingBaris[];
}

/**
 * Daftar kelayakan berperingkat untuk satu modul (Mutasi / Tugas Belajar)
 * pada satu periode — total poin tertinggi di atas. Membantu pimpinan
 * memprioritaskan usulan.
 */
export class RankingKelayakan {
  constructor(private readonly query: IKelayakanQuery) {}

  async execute(
    modul: ModulPoin,
    periode: string,
    unitKerjaIds?: string[]
  ): Promise<Result<RankingKelayakanResult, DomainError>> {
    const rows = await this.query.findRanking(modul, periode, unitKerjaIds);
    const baris: RankingBaris[] = rows.map((row, i) => ({
      rank: i + 1,
      pegawaiId: row.pegawaiId,
      namaLengkap: row.namaLengkap,
      nip: row.nip,
      jabatan: row.jabatan,
      unitKerja: row.unitKerjaNama,
      totalPoin: row.totalPoin,
      keterangan: row.keterangan,
    }));

    return ok({ modul, periode, baris });
  }
}
