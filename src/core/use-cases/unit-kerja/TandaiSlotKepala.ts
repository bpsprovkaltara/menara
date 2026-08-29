import type { PrismaClient } from "@/generated/prisma/client";
import type { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
import type { UnitKerja } from "@/core/entities/UnitKerja";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { recordAuditLog } from "@/core/services/audit-log";

export interface TandaiSlotKepalaInput {
  unitKerjaId: string;
  /** `null` mencabut penanda. */
  formasiJabatanId: string | null;
  /** User id aktor untuk audit log. */
  actorId?: string | null;
}

/**
 * Menandai formasi mana pada sebuah satker yang merupakan jabatan kepala satker.
 *
 * Penanda inilah yang menentukan baris peta jabatan mana yang boleh memicu
 * penetapan kepala. Tanpa penanda eksplisit, satu-satunya cara mengenali
 * jabatan kepala adalah menebak dari nama jabatan — dan nama "Kepala" juga
 * dipakai jabatan yang memimpin bagian di dalam satker (Kepala Bagian Umum,
 * Kepala Subbagian Umum), yang jelas tidak boleh mendapat scope seluruh satker.
 *
 * Menandai slot TIDAK ikut mengubah `kepalaId`. Penetapan orangnya tetap aksi
 * terpisah lewat `TetapkanKepalaSatker`.
 */
export class TandaiSlotKepala {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: IUnitKerjaRepository
  ) {}

  async execute(
    input: TandaiSlotKepalaInput
  ): Promise<Result<UnitKerja, DomainError>> {
    const unit = await this.prisma.unitKerja.findFirst({
      where: { id: input.unitKerjaId, deletedAt: null },
      select: { id: true, kepalaId: true, formasiKepalaId: true },
    });
    if (!unit) {
      return err(
        new NotFoundError(
          `Unit kerja "${input.unitKerjaId}" tidak ditemukan.`
        )
      );
    }

    if (input.formasiJabatanId !== null) {
      const formasi = await this.prisma.formasiJabatan.findFirst({
        where: { id: input.formasiJabatanId, deletedAt: null },
        select: { id: true, satkerId: true, jabatan: { select: { nama: true } } },
      });
      if (!formasi) {
        return err(
          new NotFoundError(
            `Formasi jabatan "${input.formasiJabatanId}" tidak ditemukan.`
          )
        );
      }
      // Batas keamanan: tanpa cek ini, slot kepala satker A bisa diarahkan ke
      // formasi satker B, dan penetapan kepala berikutnya akan memberi akses
      // lintas satker.
      if (formasi.satkerId !== input.unitKerjaId) {
        return err(
          new ValidationError(
            "Formasi jabatan tersebut bukan milik unit kerja ini."
          )
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.unitKerja.update({
        where: { id: input.unitKerjaId },
        data: { formasiKepalaId: input.formasiJabatanId },
      });
      await recordAuditLog(tx, {
        entity: "unit_kerja",
        entityId: input.unitKerjaId,
        action: "UPDATE",
        actorId: input.actorId ?? null,
        before: { formasiKepalaId: unit.formasiKepalaId },
        after: { formasiKepalaId: input.formasiJabatanId },
        catatan:
          input.formasiJabatanId === null
            ? "Penanda slot kepala satker dicabut."
            : "Slot kepala satker ditandai.",
      });
    });

    const saved = await this.repo.findById(input.unitKerjaId);
    return ok(saved!);
  }
}
