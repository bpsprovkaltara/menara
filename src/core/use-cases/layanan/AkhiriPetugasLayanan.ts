import type {
  IPetugasLayananStore,
  PetugasLayananRow,
} from "@/core/repositories/IPetugasLayananStore";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface AkhiriPetugasLayananInput {
  id: string;
  tanggalSelesai: Date;
  actorId: string | null;
}

/** Mengakhiri penetapan yang masih terbuka; barisnya tetap tersimpan. */
export class AkhiriPetugasLayanan {
  constructor(private readonly store: IPetugasLayananStore) {}

  async execute(input: AkhiriPetugasLayananInput): Promise<Result<PetugasLayananRow, DomainError>> {
    const baris = await this.store.findById(input.id);
    if (!baris) return err(new NotFoundError(`Petugas layanan "${input.id}" tidak ditemukan.`));
    if (baris.tanggalSelesai !== null) {
      return err(new ConflictError("Penetapan ini sudah berakhir."));
    }
    if (input.tanggalSelesai <= baris.tanggalMulai) {
      return err(new ValidationError("Tanggal selesai harus setelah tanggal mulai."));
    }
    return ok(await this.store.akhiriDenganAudit(input.id, input.tanggalSelesai, input.actorId));
  }
}
