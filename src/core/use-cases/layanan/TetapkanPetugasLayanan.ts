import type {
  IPetugasLayananStore,
  PetugasLayananRow,
  TetapkanPetugasInput,
} from "@/core/repositories/IPetugasLayananStore";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

/**
 * Menetapkan pegawai sebagai petugas layanan sebuah satker. Syarat: satker
 * aktif, pegawai aktif dan bertugas tepat di satker itu, masa tidak bertumpuk
 * dengan penetapan lain pegawai yang sama (diperiksa store dalam transaksi).
 */
export class TetapkanPetugasLayanan {
  constructor(private readonly store: IPetugasLayananStore) {}

  async execute(input: TetapkanPetugasInput): Promise<Result<PetugasLayananRow, DomainError>> {
    if (input.tanggalSelesai && input.tanggalSelesai <= input.tanggalMulai) {
      return err(new ValidationError("Tanggal selesai harus setelah tanggal mulai."));
    }
    if (!(await this.store.findSatkerAktif(input.satkerId))) {
      return err(new NotFoundError(`Satker "${input.satkerId}" tidak ditemukan.`));
    }
    const pegawai = await this.store.findPegawai(input.pegawaiId);
    if (!pegawai) {
      return err(new NotFoundError(`Pegawai "${input.pegawaiId}" tidak ditemukan.`));
    }
    if (pegawai.status !== "AKTIF") {
      return err(new ValidationError("Hanya pegawai berstatus aktif yang dapat menjadi petugas layanan."));
    }
    if (pegawai.unitKerjaId !== input.satkerId) {
      return err(new ConflictError(`${pegawai.namaLengkap} tidak bertugas di satker ini.`));
    }
    return ok(await this.store.tetapkanDenganAudit(input));
  }
}
