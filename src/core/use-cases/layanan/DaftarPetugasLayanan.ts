import type {
  IPetugasLayananStore,
  PetugasLayananRow,
} from "@/core/repositories/IPetugasLayananStore";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

/** Semua penetapan petugas layanan, berlaku maupun berakhir. */
export class DaftarPetugasLayanan {
  constructor(private readonly store: IPetugasLayananStore) {}

  async execute(): Promise<Result<PetugasLayananRow[], DomainError>> {
    return ok(await this.store.list());
  }
}
