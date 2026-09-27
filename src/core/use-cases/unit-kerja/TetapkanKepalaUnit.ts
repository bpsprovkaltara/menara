import type { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
import type { IUnitKerjaKepalaStore } from "@/core/repositories/IUnitKerjaKepalaStore";
import type { UnitKerja } from "@/core/entities/UnitKerja";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import {
  LABEL_ALASAN_KEPALA,
  nilaiKelayakanKepala,
} from "@/core/services/kelayakan-kepala";

export interface TetapkanKepalaUnitInput {
  unitKerjaId: string;
  /** `null` mencabut kepala. */
  pegawaiId: string | null;
  /** User id aktor untuk audit log. */
  actorId?: string | null;
}

/**
 * Menetapkan kepala unit (satker maupun Bagian/Subbagian) — kolom yang
 * menentukan scope data role KEPALA. Syarat: pegawai aktif, terdaftar tepat di
 * unit itu, dan jabatan resminya sama dengan jabatan kepala unit
 * (`nilaiKelayakanKepala`). Pencabutan sengaja tanpa syarat: pencabutan akses
 * tidak boleh terhalang keadaan data. Mutasi + audit satu transaksi (store).
 */
export class TetapkanKepalaUnit {
  constructor(
    private readonly repo: IUnitKerjaRepository,
    private readonly store: IUnitKerjaKepalaStore
  ) {}

  async execute(
    input: TetapkanKepalaUnitInput
  ): Promise<Result<UnitKerja, DomainError>> {
    const unit = await this.store.findUnitKerjaAktif(input.unitKerjaId);
    if (!unit) {
      return err(new NotFoundError(`Unit kerja "${input.unitKerjaId}" tidak ditemukan.`));
    }

    if (input.pegawaiId !== null) {
      if (unit.jabatanKepalaId === null) {
        return err(new ValidationError("Tentukan jabatan kepala unit ini dulu."));
      }
      const pegawai = await this.store.findPegawai(input.pegawaiId);
      if (!pegawai) {
        return err(new NotFoundError(`Pegawai "${input.pegawaiId}" tidak ditemukan.`));
      }
      const alasan = nilaiKelayakanKepala(unit, pegawai);
      if (alasan.includes("TIDAK_AKTIF")) {
        return err(
          new ValidationError("Hanya pegawai berstatus aktif yang dapat ditetapkan sebagai kepala unit.")
        );
      }
      if (alasan.length > 0) {
        return err(
          new ConflictError(
            `${pegawai.namaLengkap} tidak dapat ditetapkan: ${alasan
              .map((a) => LABEL_ALASAN_KEPALA[a])
              .join("; ")}.`
          )
        );
      }
    }

    await this.store.tetapkanKepalaDenganAudit(input.unitKerjaId, input.pegawaiId, {
      action: "UPDATE",
      actorId: input.actorId ?? null,
      before: { kepalaId: unit.kepalaId },
      after: { kepalaId: input.pegawaiId },
      catatan: input.pegawaiId === null ? "Kepala unit dicabut." : "Kepala unit ditetapkan.",
    });

    const saved = await this.repo.findById(input.unitKerjaId);
    return ok(saved!);
  }
}
