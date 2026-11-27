import type { IJabatanKabagUmumStore } from "@/core/repositories/IJabatanKabagUmumStore";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface TetapkanJabatanKabagUmumInput {
  unitKerjaId: string;
  /** `null` mengosongkan pilihan. */
  jabatanId: string | null;
  /** User id aktor untuk audit log. */
  actorId?: string | null;
}

/**
 * Menunjuk jabatan yang berperan sebagai Kepala Bagian Umum. Hanya satker
 * provinsi; pembaca tiket mengenali pemangkunya dari kolom ini. Mutasi + audit
 * satu transaksi (store).
 */
export class TetapkanJabatanKabagUmum {
  constructor(private readonly store: IJabatanKabagUmumStore) {}

  async execute(
    input: TetapkanJabatanKabagUmumInput
  ): Promise<Result<{ unitKerjaId: string; jabatanKabagUmumId: string | null }, DomainError>> {
    const unit = await this.store.findUnitKerjaAktif(input.unitKerjaId);
    if (!unit) {
      return err(new NotFoundError(`Unit kerja "${input.unitKerjaId}" tidak ditemukan.`));
    }
    if (unit.jenisSatker !== "PROVINSI") {
      return err(
        new ValidationError("Jabatan Kepala Bagian Umum hanya dapat ditentukan pada satker provinsi.")
      );
    }
    if (input.jabatanId !== null) {
      const jabatan = await this.store.findJabatan(input.jabatanId);
      if (!jabatan || !jabatan.aktif) {
        return err(new ValidationError("Jabatan tidak ditemukan di katalog atau sudah tidak aktif."));
      }
    }

    await this.store.tetapkanDenganAudit(input.unitKerjaId, input.jabatanId, {
      action: "UPDATE",
      actorId: input.actorId ?? null,
      before: { jabatanKabagUmumId: unit.jabatanKabagUmumId },
      after: { jabatanKabagUmumId: input.jabatanId },
      catatan:
        input.jabatanId === null
          ? "Jabatan Kepala Bagian Umum dikosongkan."
          : "Jabatan Kepala Bagian Umum ditetapkan.",
    });
    return ok({ unitKerjaId: input.unitKerjaId, jabatanKabagUmumId: input.jabatanId });
  }
}
