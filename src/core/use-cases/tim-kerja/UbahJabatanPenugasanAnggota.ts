/**
 * Modul: Use case: UbahJabatanPenugasanAnggota
 * Tanggung jawab: Mengganti jabatan penugasan anggota dengan menutup baris
 * lama di tanggalEfektif-1 hari lalu membuka baris baru di tim dan satker
 * yang sama; sumber diwarisi. Slot baru wajib ∈ M2M tim.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type { KeanggotaanTim } from "@/core/entities/KeanggotaanTim";
import {
  ConflictError,
  DomainError,
  NotFoundError,
  ValidationError,
} from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { recordAuditLog } from "@/core/services/audit-log";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { mapKeanggotaanToEntity, tambahHari } from "./keanggotaan-helpers";

export interface UbahJabatanPenugasanAnggotaInput {
  keanggotaanId: string;
  jabatanPenugasanId: string;
  tanggalEfektif: Date;
  actorId?: string | null;
  /** Konsistensi path vs data: bila diisi dan baris bukan milik tim itu → NotFoundError. */
  timKerjaId?: string;
}

export class UbahJabatanPenugasanAnggota {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    input: UbahJabatanPenugasanAnggotaInput,
  ): Promise<Result<KeanggotaanTim, DomainError>> {
    const baris = await this.prisma.keanggotaanTim.findFirst({
      where: { id: input.keanggotaanId },
      select: {
        id: true,
        timKerjaId: true,
        unitKerjaId: true,
        pegawaiId: true,
        jabatanPenugasanId: true,
        sumber: true,
        tglMulai: true,
        tglSelesai: true,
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
    if (input.tanggalEfektif <= baris.tglMulai) {
      return err(
        new ValidationError(
          "Tanggal efektif harus setelah tanggal mulai keanggotaan",
        ),
      );
    }

    const tim = await this.prisma.timKerja.findFirst({
      where: { id: baris.timKerjaId, deletedAt: null },
      select: { slot: { select: { jabatanPenugasanId: true } } },
    });
    if (!tim) return err(new NotFoundError("Tim tidak ditemukan"));

    const slotIds = new Set(tim.slot.map((s) => s.jabatanPenugasanId));
    if (!slotIds.has(input.jabatanPenugasanId)) {
      return err(new ValidationError("Jabatan penugasan bukan slot tim ini"));
    }

    const tglTutup = tambahHari(input.tanggalEfektif, -1);
    try {
      const created = await withPrismaErrorMapping(() =>
        this.prisma.$transaction(async (tx) => {
          await tx.keanggotaanTim.update({
            where: { id: baris.id },
            data: { tglSelesai: tglTutup },
          });
          await recordAuditLog(tx, {
            entity: "keanggotaan_tim",
            entityId: baris.id,
            action: "UPDATE",
            actorId: input.actorId ?? null,
            before: {
              tglSelesai: null,
              jabatanPenugasanId: baris.jabatanPenugasanId,
            },
            after: { tglSelesai: tglTutup },
            catatan: "Jabatan penugasan anggota diubah — baris lama ditutup",
          });

          const row = await tx.keanggotaanTim.create({
            data: {
              timKerjaId: baris.timKerjaId,
              unitKerjaId: baris.unitKerjaId,
              pegawaiId: baris.pegawaiId,
              jabatanPenugasanId: input.jabatanPenugasanId,
              sumber: baris.sumber,
              tglMulai: input.tanggalEfektif,
            },
          });
          await recordAuditLog(tx, {
            entity: "keanggotaan_tim",
            entityId: row.id,
            action: "CREATE",
            actorId: input.actorId ?? null,
            after: {
              timKerjaId: baris.timKerjaId,
              unitKerjaId: baris.unitKerjaId,
              pegawaiId: baris.pegawaiId,
              jabatanPenugasanId: input.jabatanPenugasanId,
              tglMulai: input.tanggalEfektif,
            },
            catatan: "Baris baru jabatan penugasan anggota",
          });
          return row;
        }),
      );
      return ok(mapKeanggotaanToEntity(created));
    } catch (error) {
      if (error instanceof DomainError) return err(error);
      throw error;
    }
  }
}
