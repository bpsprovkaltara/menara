import {
  IKebutuhanPegawaiRepository,
  KebutuhanPegawaiDetailDTO,
} from "@/core/repositories/IKebutuhanPegawaiRepository";
import { IFormasiJabatanRepository } from "@/core/repositories/IFormasiJabatanRepository";
import { KebutuhanPegawai } from "@/core/entities/KebutuhanPegawai";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface SetKebutuhanTahunanInput {
  formasiJabatanId: string;
  tahun: number;
  kebutuhan: number;
  existing: number;
  detail?: KebutuhanPegawaiDetailDTO[];
}

/**
 * Menetapkan angka Kebutuhan/Existing satu jabatan untuk satu tahun.
 * Bersifat upsert: pemanggilan ulang untuk `(formasiJabatan, tahun)` yang sama
 * memperbarui angkanya — sesuai sifat spreadsheet ABK yang direvisi berkala.
 */
export class SetKebutuhanTahunan {
  constructor(
    private readonly repo: IKebutuhanPegawaiRepository,
    private readonly formasiRepo: IFormasiJabatanRepository
  ) {}

  async execute(input: SetKebutuhanTahunanInput): Promise<Result<KebutuhanPegawai, DomainError>> {
    const formasi = await this.formasiRepo.findById(input.formasiJabatanId);
    if (!formasi) {
      return err(new NotFoundError(`Formasi jabatan dengan id "${input.formasiJabatanId}" tidak ditemukan`
      ));
    }

    const detail = input.detail ?? [];
    const jenjangUnik = new Set(detail.map((d) => d.jenjangJabatanId));
    if (jenjangUnik.size !== detail.length) {
      return err(new ConflictError("Rincian kebutuhan memuat jenjang jabatan ganda"));
    }

    return ok(await this.repo.upsert({
      formasiJabatanId: input.formasiJabatanId,
      tahun: input.tahun,
      kebutuhan: input.kebutuhan,
      existing: input.existing,
      detail,
    }));
  }
}
