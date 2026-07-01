import { randomUUID } from "crypto";
import { PrismaClient } from "@/generated/prisma/client";
import {
  IAkBulananRepository,
} from "@/core/repositories/IAkBulananRepository";
import { AkBulanan } from "@/core/entities/AkBulanan";
import { hitungAkFinal } from "@/shared/utils/pak";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { recordAuditLog } from "@/core/services/audit-log";

export interface UpsertAkBulananInput {
  pegawaiId: string;
  tahun: number;
  bulan: number;
  predikatSkpId?: string | null;
  akManual?: number | null;
  catatan?: string | null;
  createdBy?: string | null;
}

/**
 * Upsert capaian AK satu pegawai untuk satu bulan. Menghitung `akFinal`/`sumberAk`
 * via `hitungAkFinal` (prioritas manual → MANUAL, else predikat SKP → SKP).
 *
 * A4: mutasi dan audit log ditulis dalam satu `$transaction`.
 * ponytail: bypasses repo.upsert di jalur tx untuk menjamin atomisitas dengan audit.
 */
export class UpsertAkBulanan {
  constructor(
    private readonly repo: IAkBulananRepository,
    private readonly prisma: PrismaClient
  ) {}

  async execute(
    input: UpsertAkBulananInput
  ): Promise<Result<AkBulanan, DomainError>> {
    if (input.akManual == null && !input.predikatSkpId) {
      return err(
        new ValidationError(
          "Isi salah satu: predikat SKP atau AK manual untuk bulan ini."
        )
      );
    }

    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: input.pegawaiId, deletedAt: null },
      include: { jenjangJabatan: { select: { koefisienTahunan: true } } },
    });
    if (!pegawai) {
      return err(
        new NotFoundError(
          `Pegawai dengan id "${input.pegawaiId}" tidak ditemukan`
        )
      );
    }

    // Path SKP butuh koefisien jenjang + pengali predikat.
    let pengali = 0;
    const koefisienTahunan = pegawai.jenjangJabatan?.koefisienTahunan ?? null;
    if (input.akManual == null) {
      if (koefisienTahunan == null) {
        return err(
          new ValidationError(
            "Jenjang jabatan pegawai belum diisi; pakai AK manual atau lengkapi jenjang."
          )
        );
      }
      const predikat = await this.prisma.predikatSkp.findUnique({
        where: { id: input.predikatSkpId! },
        select: { pengali: true },
      });
      if (!predikat) {
        return err(
          new NotFoundError(
            `Predikat SKP dengan id "${input.predikatSkpId}" tidak ditemukan`
          )
        );
      }
      pengali = predikat.pengali;
    }

    const { akFinal, sumberAk } = hitungAkFinal({
      akManual: input.akManual,
      koefisienTahunan: koefisienTahunan ?? 0,
      pengali,
    });

    // Snapshot before untuk audit
    const before = await this.prisma.akBulanan.findFirst({
      where: { pegawaiId: input.pegawaiId, tahun: input.tahun, bulan: input.bulan },
    });

    const predikatSkpId =
      input.akManual == null ? (input.predikatSkpId ?? null) : null;

    // A4: upsert + audit dalam satu transaksi
    const raw = await this.prisma.$transaction(async (tx) => {
      const result = await tx.akBulanan.upsert({
        where: {
          pegawaiId_tahun_bulan: {
            pegawaiId: input.pegawaiId,
            tahun: input.tahun,
            bulan: input.bulan,
          },
        },
        create: {
          id: before?.id ?? randomUUID(),
          pegawaiId: input.pegawaiId,
          tahun: input.tahun,
          bulan: input.bulan,
          predikatSkpId,
          akManual: input.akManual ?? null,
          akFinal,
          sumberAk,
          catatan: input.catatan ?? null,
          createdBy: input.createdBy ?? null,
        },
        update: {
          predikatSkpId,
          akManual: input.akManual ?? null,
          akFinal,
          sumberAk,
          catatan: input.catatan ?? null,
        },
      });
      await recordAuditLog(tx, {
        entity: "ak_bulanan",
        entityId: result.id,
        action: before ? "UPDATE" : "CREATE",
        actorId: input.createdBy ?? null,
        before: before
          ? { akFinal: before.akFinal, sumberAk: before.sumberAk, akManual: before.akManual }
          : null,
        after: { akFinal, sumberAk, akManual: input.akManual ?? null },
      });
      return result;
    });

    return ok(
      AkBulanan.reconstitute({
        id: raw.id,
        pegawaiId: raw.pegawaiId,
        tahun: raw.tahun,
        bulan: raw.bulan,
        predikatSkpId: raw.predikatSkpId,
        akManual: raw.akManual,
        akFinal: raw.akFinal,
        sumberAk: raw.sumberAk,
        catatan: raw.catatan,
        createdBy: raw.createdBy,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      })
    );
  }
}
