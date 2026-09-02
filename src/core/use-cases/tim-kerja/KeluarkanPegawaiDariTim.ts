/**
 * Modul: Use case: KeluarkanPegawaiDariTim
 * Tanggung jawab: Menutup baris keanggotaan (tglSelesai = tanggalEfektif,
 * TANPA membuka baris baru, bukan −1 hari). Spec §5.3: tanggalEfektif <
 * tglMulai → ValidationError; baris sudah tertutup → ConflictError. Audit
 * UPDATE di transaksi yang sama.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { recordAuditLog } from "@/core/services/audit-log";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";

export interface KeluarkanPegawaiDariTimInput {
  keanggotaanId: string;
  tanggalEfektif: Date;
  keterangan?: string | null;
  actorId?: string | null;
  /**
   * Konsistensi path vs data: bila diisi (dari param route `/tim-kerja/{id}/...`)
   * dan baris bukan milik tim itu → NotFoundError, supaya URL tidak bisa
   * menyasar keanggotaan tim lain.
   */
  timKerjaId?: string;
}

export class KeluarkanPegawaiDariTim {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    input: KeluarkanPegawaiDariTimInput,
  ): Promise<Result<void, DomainError>> {
    const baris = await this.prisma.keanggotaanTim.findFirst({
      where: { id: input.keanggotaanId },
      select: {
        id: true,
        timKerjaId: true,
        unitKerjaId: true,
        jabatanPenugasanId: true,
        tglMulai: true,
        tglSelesai: true,
        keterangan: true,
      },
    });
    if (!baris) return err(new NotFoundError("Keanggotaan tidak ditemukan"));

    if (
      input.timKerjaId !== undefined &&
      baris.timKerjaId !== input.timKerjaId
    ) {
      return err(new NotFoundError("Keanggotaan tidak ditemukan"));
    }

    if (baris.tglSelesai !== null) {
      return err(new ConflictError("Keanggotaan sudah ditutup"));
    }
    if (input.tanggalEfektif < baris.tglMulai) {
      return err(
        new ValidationError(
          "Tanggal efektif tidak boleh sebelum tanggal mulai keanggotaan",
        ),
      );
    }

    await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.keanggotaanTim.update({
          where: { id: input.keanggotaanId },
          data: {
            tglSelesai: input.tanggalEfektif,
            ...(input.keterangan !== undefined && {
              keterangan: input.keterangan,
            }),
          },
        });
        await recordAuditLog(tx, {
          entity: "keanggotaan_tim",
          entityId: input.keanggotaanId,
          action: "UPDATE",
          actorId: input.actorId ?? null,
          before: { tglSelesai: null },
          after: { tglSelesai: input.tanggalEfektif },
          catatan: "Anggota dikeluarkan dari tim",
        });
      }),
    );

    return ok(undefined);
  }
}
