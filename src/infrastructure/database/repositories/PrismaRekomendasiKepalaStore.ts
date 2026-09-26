/**
 * Modul: PrismaRekomendasiKepalaStore
 * Tanggung jawab: Implementasi port IRekomendasiKepalaStore — mutasi
 * rekomendasi + audit log dalam satu transaksi.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IRekomendasiKepalaStore,
  RekomendasiAuditInput,
  RekomendasiUpsertData,
} from "@/core/repositories/IRekomendasiKepalaStore";
import { recordAuditLog } from "@/core/services/audit-log";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";

export class PrismaRekomendasiKepalaStore implements IRekomendasiKepalaStore {
  constructor(private readonly prisma: PrismaClient) {}

  findUnitKerjaPegawaiAktif(pegawaiId: string) {
    return this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { unitKerjaId: true },
    });
  }

  findUnitKerjaPegawai(pegawaiId: string) {
    return this.prisma.pegawai.findUnique({
      where: { id: pegawaiId },
      select: { unitKerjaId: true },
    });
  }

  async upsertDenganAudit(
    data: RekomendasiUpsertData,
    audit: RekomendasiAuditInput
  ): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.rekomendasiKepala.upsert({
          where: {
            pegawaiId_periode_modul_pengusulId: {
              pegawaiId: data.pegawaiId,
              periode: data.periode,
              modul: data.modul,
              pengusulId: data.pengusulId,
            },
          },
          create: {
            id: data.id,
            pegawaiId: data.pegawaiId,
            periode: data.periode,
            modul: data.modul,
            pengusulId: data.pengusulId,
            catatan: data.catatan,
          },
          update: {
            pengusulId: data.pengusulId,
            catatan: data.catatan,
            deletedAt: null,
          },
        });
        await recordAuditLog(tx, {
          entity: "rekomendasi_kepala",
          entityId: data.id,
          ...audit,
        });
      })
    );
  }

  async deleteDenganAudit(
    id: string,
    audit: RekomendasiAuditInput
  ): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.rekomendasiKepala.delete({ where: { id } });
        await recordAuditLog(tx, {
          entity: "rekomendasi_kepala",
          entityId: id,
          ...audit,
        });
      })
    );
  }
}
