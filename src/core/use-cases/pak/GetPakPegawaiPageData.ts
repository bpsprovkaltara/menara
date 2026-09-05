import type {
  IPakQuery,
  PakPegawaiPageRow,
  PakRingkasanPegawaiPage,
} from "@/core/repositories/IPakQuery";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface GetPakPegawaiPageDataInput {
  search?: string;
  unitKerjaId?: string;
  tahun: number;
  skip: number;
  take: number;
}

export interface GetPakPegawaiPageDataResult {
  rows: PakPegawaiPageRow[];
  total: number;
  ringkasan: PakRingkasanPegawaiPage;
}

/** Bundle data halaman daftar PAK per pegawai: baris terpaginasi + ringkasan. */
export class GetPakPegawaiPageData {
  constructor(private readonly query: IPakQuery) {}

  async execute(
    input: GetPakPegawaiPageDataInput
  ): Promise<Result<GetPakPegawaiPageDataResult, DomainError>> {
    const [page, ringkasan] = await Promise.all([
      this.query.findPakPegawaiPage(input),
      this.query.hitungRingkasanPakPegawai(input.tahun),
    ]);
    return ok({ rows: page.rows, total: page.total, ringkasan });
  }
}
