import type { IPenetapanPakRepository } from "@/core/repositories/IPenetapanPakRepository";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

/**
 * Id pegawai (dari daftar yang diberikan) yang sudah punya penetapan PAK —
 * dasar gate siap-usul di halaman persetujuan pimpinan.
 */
export class ListPegawaiIdsDenganPenetapanPak {
  constructor(private readonly repository: IPenetapanPakRepository) {}

  async execute(
    pegawaiIds: string[]
  ): Promise<Result<string[], DomainError>> {
    return ok(await this.repository.findPegawaiIdsDenganPenetapanPak(pegawaiIds));
  }
}
