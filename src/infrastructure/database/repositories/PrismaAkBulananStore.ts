/**
 * Modul: Infrastructure: PrismaAkBulananStore.ts
 * Tanggung jawab: Implementasi Prisma dari port IAkBulananStore — mutasi
 * AK bulanan + audit log dalam satu transaksi (A4).
 */

import { randomUUID } from "crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import type {
  AkBulananRow,
  AkBulananUpsertData,
  IAkBulananStore,
} from "@/core/repositories/IAkBulananStore";
import { recordAuditLog } from "@/core/services/audit-log";

export class PrismaAkBulananStore implements IAkBulananStore {
  constructor(private readonly prisma: PrismaClient) {}

  findPegawaiKoefisien(pegawaiId: string) {
    return this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { jenjangJabatan: { select: { koefisienTahunan: true } } },
    });
  }

  findPredikatPengali(predikatSkpId: string) {
    return this.prisma.predikatSkp.findUnique({
      where: { id: predikatSkpId },
      select: { pengali: true },
    });
  }

  findAkBulananRingkas(pegawaiId: string, tahun: number, bulan: number) {
    return this.prisma.akBulanan.findFirst({
      where: { pegawaiId, tahun, bulan },
      select: { id: true, akFinal: true, sumberAk: true, akManual: true },
    });
  }

  async upsertDenganAudit(
    data: AkBulananUpsertData,
    audit: Parameters<IAkBulananStore["upsertDenganAudit"]>[1]
  ): Promise<AkBulananRow> {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.akBulanan.upsert({
        where: {
          pegawaiId_tahun_bulan: {
            pegawaiId: data.pegawaiId,
            tahun: data.tahun,
            bulan: data.bulan,
          },
        },
        create: {
          id: data.existingId ?? randomUUID(),
          pegawaiId: data.pegawaiId,
          tahun: data.tahun,
          bulan: data.bulan,
          predikatSkpId: data.predikatSkpId,
          akManual: data.akManual,
          akFinal: data.akFinal,
          sumberAk: data.sumberAk,
          catatan: data.catatan,
          createdBy: data.createdBy,
        },
        update: {
          predikatSkpId: data.predikatSkpId,
          akManual: data.akManual,
          akFinal: data.akFinal,
          sumberAk: data.sumberAk,
          catatan: data.catatan,
        },
      });
      await recordAuditLog(tx, {
        entity: "ak_bulanan",
        entityId: result.id,
        action: audit.action,
        actorId: audit.actorId,
        before: audit.before,
        after: audit.after,
      });
      return result;
    });
  }

  async deleteDenganAudit(
    id: string,
    audit: { actorId: string | null; before: object | null }
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.akBulanan.delete({ where: { id } });
      await recordAuditLog(tx, {
        entity: "ak_bulanan",
        entityId: id,
        action: "DELETE",
        actorId: audit.actorId,
        before: audit.before,
        after: null,
      });
    });
  }
}
