/**
 * Modul: Use case: UbahPeranAnggota
 * Tanggung jawab: Mengganti peran anggota tim dengan menutup baris lama di
 * tanggalEfektif-1 hari lalu membuka baris baru di tim yang sama dengan
 * peran baru; jenis dan sumber diwarisi. Inilah yang membuat riwayat "pernah
 * jadi ketua tim X" terekam (spec §5.3).
 *
 * Aturan: baris harus aktif; tanggalEfektif > tglMulai; naik ke KETUA dari
 * baris SECONDARY → ValidationError (keputusan #6); naik ke KETUA saat ketua
 * aktif lain ada → ConflictError.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type { KeanggotaanTim } from "@/core/entities/KeanggotaanTim";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { recordAuditLog } from "@/core/services/audit-log";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { mapKeanggotaanToEntity, tambahHari } from "./keanggotaan-helpers";

export interface UbahPeranAnggotaInput {
  keanggotaanId: string;
  peranBaru: "KETUA" | "WAKIL" | "ANGGOTA";
  tanggalEfektif: Date;
  actorId?: string | null;
  /**
   * Konsistensi path vs data: bila diisi (dari param route `/tim-kerja/{id}/...`)
   * dan baris bukan milik tim itu → NotFoundError.
   */
  timKerjaId?: string;
}

export class UbahPeranAnggota {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    input: UbahPeranAnggotaInput,
  ): Promise<Result<KeanggotaanTim, DomainError>> {
    const baris = await this.prisma.keanggotaanTim.findFirst({
      where: { id: input.keanggotaanId },
      select: {
        id: true,
        timKerjaId: true,
        pegawaiId: true,
        peran: true,
        jenis: true,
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
    if (input.peranBaru === "KETUA" && baris.jenis !== "PRIMARY") {
      return err(new ValidationError("Ketua tim harus keanggotaan utama"));
    }

    if (input.peranBaru === "KETUA") {
      const ketuaAktifLain = await this.prisma.keanggotaanTim.findFirst({
        where: {
          timKerjaId: baris.timKerjaId,
          peran: "KETUA",
          tglSelesai: null,
          NOT: { id: baris.id },
        },
        select: { id: true },
      });
      if (ketuaAktifLain) {
        return err(new ConflictError("Tim sudah memiliki ketua aktif"));
      }
    }

    const tglTutup = tambahHari(input.tanggalEfektif, -1);
    // withPrismaErrorMapping: P2002 dari partial index (mis. ketua ganda pada
    // balapan bersamaan) → ConflictError, bukan 500.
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
          before: { tglSelesai: null, peran: baris.peran },
          after: { tglSelesai: tglTutup },
          catatan: "Peran anggota diubah — baris lama ditutup",
        });

        const row = await tx.keanggotaanTim.create({
          data: {
            timKerjaId: baris.timKerjaId,
            pegawaiId: baris.pegawaiId,
            peran: input.peranBaru,
            jenis: baris.jenis,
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
            pegawaiId: baris.pegawaiId,
            peran: input.peranBaru,
            jenis: baris.jenis,
            tglMulai: input.tanggalEfektif,
          },
          catatan: "Baris baru peran anggota",
        });
        return row;
      }),
    );

    return ok(mapKeanggotaanToEntity(created));
  }
}
