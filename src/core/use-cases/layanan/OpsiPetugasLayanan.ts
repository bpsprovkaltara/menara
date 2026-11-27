import type {
  IPetugasLayananStore,
  OpsiPetugasLayanan as Opsi,
} from "@/core/repositories/IPetugasLayananStore";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

/** Pilihan satker dan pegawai aktif untuk formulir penetapan petugas. */
export class OpsiPetugasLayanan {
  constructor(private readonly store: IPetugasLayananStore) {}

  async execute(): Promise<Result<Opsi, DomainError>> {
    return ok(await this.store.listOpsi());
  }
}
