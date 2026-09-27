import { IUnitKerjaRepository, UpdateUnitKerjaDTO } from "@/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "@/core/entities/UnitKerja";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class UpdateUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(id: string, data: UpdateUnitKerjaDTO): Promise<Result<UnitKerja, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Unit kerja dengan id "${id}" tidak ditemukan`));
    }

    if (data.code && data.code !== existing.code) {
      const duplicate = await this.repo.findByCode(data.code);
      if (duplicate) {
        return err(new ConflictError(`Unit kerja dengan kode "${data.code}" sudah ada`));
      }
    }

    // kodeBps, kodeOrg, dan jenisSatker tidak dapat disunting lewat PATCH —
    // bila kosong, hanya seed yang dapat memperbaikinya.
    if (
      existing.kodeBps === null ||
      existing.kodeOrg === null ||
      existing.jenisSatker === null
    ) {
      return err(
        new ValidationError("Unit kerja harus memiliki metadata satker lengkap"),
      );
    }

    // Pengosongan eksplisit selalu ditolak (ADR 0014).
    if (data.wilayah === null || data.jabatanKepalaId === null) {
      return err(
        new ValidationError("Wilayah dan jabatan kepala satker tidak boleh kosong"),
      );
    }

    // Wilayah dan jabatan kepala justru DIISI lewat panel ini, jadi yang
    // diperiksa keadaan sesudah perubahan — bukan sebelumnya. Memeriksa
    // keadaan lama membuat baris yang belum terisi tidak akan pernah bisa
    // diisi lewat layar.
    const wilayahAkhir = data.wilayah ?? existing.wilayah;
    const jabatanKepalaAkhir = data.jabatanKepalaId ?? existing.jabatanKepalaId;
    if (wilayahAkhir === null || jabatanKepalaAkhir === null) {
      return err(
        new ValidationError("Wilayah dan jabatan kepala satker tidak boleh kosong"),
      );
    }

    const nextLevel = data.level ?? existing.level;
    const nextParentId =
      data.parentId === undefined ? existing.parentId : data.parentId;
    if (existing.jenisSatker === "PROVINSI") {
      if (nextParentId !== null || nextLevel !== 1) {
        return err(
          new ValidationError("Satker provinsi harus berada di level 1 tanpa induk"),
        );
      }
    } else {
      if (nextParentId === null || nextLevel !== 2) {
        return err(
          new ValidationError(
            "Satker kabupaten/kota harus berada di level 2 dengan induk provinsi",
          ),
        );
      }
      const parent = await this.repo.findById(nextParentId);
      if (!parent || parent.jenisSatker !== "PROVINSI") {
        return err(
          new ValidationError("Induk satker kabupaten/kota harus satker provinsi"),
        );
      }
    }

    if (data.jabatanKepalaId !== undefined) {
      const jabatan = await this.repo.findJabatanUntukKepalaUnit(data.jabatanKepalaId);
      if (!jabatan) {
        return err(new ValidationError("Jabatan kepala tidak ditemukan di katalog."));
      }
      if (!jabatan.aktif || !jabatan.pimpinanUnit) {
        return err(
          new ValidationError(
            "Jabatan kepala harus jabatan aktif yang ditandai pimpinan unit di katalog."
          )
        );
      }
    }

    return ok(await this.repo.update(id, data));
  }
}
