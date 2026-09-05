import type {
  IPegawaiDetailQuery,
  PegawaiDetailData,
} from "@/core/repositories/IPegawaiDetailQuery";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface GetDetailPegawaiInput {
  id: string;
  riwayatSkip: number;
  riwayatTake: number;
}

/**
 * Bundle detail pegawai (profil + relasi bernama + akun + riwayat jabatan
 * terpaginasi + keanggotaan aktif) untuk halaman detail. Pegawai tidak ada /
 * terhapus → NotFoundError agar halaman merender 404, bukan error boundary.
 */
export class GetDetailPegawai {
  constructor(private readonly query: IPegawaiDetailQuery) {}

  async execute(
    input: GetDetailPegawaiInput
  ): Promise<Result<PegawaiDetailData, DomainError>> {
    const data = await this.query.findDetail(input);
    if (!data) {
      return err(
        new NotFoundError(`Pegawai dengan id "${input.id}" tidak ditemukan`)
      );
    }
    return ok(data);
  }
}
