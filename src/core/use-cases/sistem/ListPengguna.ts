import type {
  ISistemPageQuery,
  PenggunaFilter,
  PenggunaRow,
} from "@/core/repositories/ISistemPageQuery";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

/** Daftar user aktif untuk halaman Kelola Pengguna (SUPER_ADMIN). */
export class ListPengguna {
  constructor(private readonly query: ISistemPageQuery) {}

  async execute(
    filter?: PenggunaFilter
  ): Promise<Result<PenggunaRow[], DomainError>> {
    return ok(await this.query.listPengguna(filter));
  }
}
