import { StatusPegawai, type PrismaClient } from "@/generated/prisma/client";
import type { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
import type { UnitKerja } from "@/core/entities/UnitKerja";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { recordAuditLog } from "@/core/services/audit-log";
import { effectiveOnDate } from "@/core/use-cases/abk/workforce-snapshot";

export interface TetapkanKepalaSatkerInput {
  unitKerjaId: string;
  /** `null` mencabut kepala satker. */
  pegawaiId: string | null;
  /** User id aktor untuk audit log. */
  actorId?: string | null;
  /** Tanggal acuan jendela penugasan. Default: sekarang. */
  pada?: Date;
}

/**
 * Menetapkan kepala satker — kolom yang menentukan scope data role KEPALA
 * (`resolveKepalaUnitScope`).
 *
 * Aturan intinya: pegawai hanya bisa jadi kepala kalau ia memang sedang
 * mengisi slot kepala satker itu di peta jabatan. Inilah yang membuat
 * "penetapan hanya lewat peta jabatan" menjadi aturan yang ditegakkan, bukan
 * sekadar konvensi UI yang bisa dilewati dengan memanggil API langsung.
 *
 * Yang sengaja TIDAK dilakukan di sini: menurunkan `kepalaId` otomatis dari
 * penugasan. Penetapan tetap satu-satunya lewat aksi admin yang tercatat di
 * audit log, bukan diturunkan otomatis dari isi tabel penugasan.
 */
export class TetapkanKepalaSatker {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: IUnitKerjaRepository
  ) {}

  async execute(
    input: TetapkanKepalaSatkerInput
  ): Promise<Result<UnitKerja, DomainError>> {
    const unit = await this.prisma.unitKerja.findFirst({
      where: { id: input.unitKerjaId, deletedAt: null },
      select: { id: true, kepalaId: true },
    });
    if (!unit) {
      return err(
        new NotFoundError(`Unit kerja "${input.unitKerjaId}" tidak ditemukan.`)
      );
    }

    // Pencabutan sengaja tanpa syarat apa pun: kalau akses harus dicabut,
    // jangan sampai terhalang keadaan data penugasan.
    const calonKepalaId = input.pegawaiId;
    if (calonKepalaId !== null) {
      const guard = await this.assertPegawaiMengisiSlot(
        input.unitKerjaId,
        calonKepalaId,
        input.pada ?? new Date()
      );
      if (guard) return err(guard);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.unitKerja.update({
        where: { id: input.unitKerjaId },
        data: { kepalaId: input.pegawaiId },
      });
      await recordAuditLog(tx, {
        entity: "unit_kerja",
        entityId: input.unitKerjaId,
        action: "UPDATE",
        actorId: input.actorId ?? null,
        before: { kepalaId: unit.kepalaId },
        after: { kepalaId: input.pegawaiId },
        catatan:
          input.pegawaiId === null
            ? "Kepala satker dicabut."
            : "Kepala satker ditetapkan.",
      });
    });

    const saved = await this.repo.findById(input.unitKerjaId);
    return ok(saved!);
  }

  /** `null` bila lolos; `DomainError` bila ada aturan yang dilanggar. */
  private async assertPegawaiMengisiSlot(
    unitKerjaId: string,
    pegawaiId: string,
    pada: Date
  ): Promise<DomainError | null> {
    // Kursi kepala satker diturunkan: formasi di satker ini yang jabatannya
    // berflag `kepalaSatker` di katalog.
    const kursiKepala = await this.prisma.formasiJabatan.findFirst({
      where: {
        satkerId: unitKerjaId,
        deletedAt: null,
        jabatan: { kepalaSatker: true },
      },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    if (!kursiKepala) {
      return new ValidationError(
        "Belum ada formasi jabatan kepala di satker ini. Tambahkan formasinya dulu di Peta Jabatan."
      );
    }

    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { id: true, namaLengkap: true, status: true },
    });
    if (!pegawai) {
      return new NotFoundError(`Pegawai "${pegawaiId}" tidak ditemukan.`);
    }
    if (pegawai.status !== StatusPegawai.AKTIF) {
      return new ValidationError(
        "Hanya pegawai berstatus aktif yang dapat ditetapkan sebagai kepala satker."
      );
    }

    const penugasan = await this.prisma.penugasanJabatan.findMany({
      where: { formasiJabatanId: kursiKepala.id },
      select: { pegawaiId: true, tglMulai: true, tglSelesai: true },
    });
    const mengisi = penugasan.some(
      (row) => row.pegawaiId === pegawaiId && effectiveOnDate(row, pada)
    );
    if (!mengisi) {
      return new ConflictError(
        `${pegawai.namaLengkap} tidak sedang mengisi jabatan kepala satker ini. Buat penugasannya lebih dulu di Peta Jabatan.`
      );
    }

    return null;
  }
}
