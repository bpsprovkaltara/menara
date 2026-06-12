import {
  IKebutuhanPegawaiRepository,
  KebutuhanPegawaiDetailDTO,
} from "@/core/repositories/IKebutuhanPegawaiRepository";
import { IFormasiJabatanRepository } from "@/core/repositories/IFormasiJabatanRepository";
import { KebutuhanPegawai } from "@/core/entities/KebutuhanPegawai";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";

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

  async execute(input: SetKebutuhanTahunanInput): Promise<KebutuhanPegawai> {
    const formasi = await this.formasiRepo.findById(input.formasiJabatanId);
    if (!formasi) {
      throw new NotFoundError(`Formasi jabatan dengan id "${input.formasiJabatanId}" tidak ditemukan`
      );
    }

    const detail = input.detail ?? [];
    const jenjangUnik = new Set(detail.map((d) => d.jenjangJabatanId));
    if (jenjangUnik.size !== detail.length) {
      throw new ConflictError("Rincian kebutuhan memuat jenjang jabatan ganda");
    }

    return this.repo.upsert({
      formasiJabatanId: input.formasiJabatanId,
      tahun: input.tahun,
      kebutuhan: input.kebutuhan,
      existing: input.existing,
      detail,
    });
  }
}
