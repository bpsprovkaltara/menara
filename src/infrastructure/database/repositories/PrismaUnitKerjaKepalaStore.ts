/**
 * Modul: PrismaUnitKerjaKepalaStore
 * Tanggung jawab: Implementasi port IUnitKerjaKepalaStore — pembacaan
 * prasyarat penetapan kepala + mutasi kepalaId dan audit dalam satu
 * transaksi.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IUnitKerjaKepalaStore,
  UnitKerjaKepalaAuditInput,
} from "@/core/repositories/IUnitKerjaKepalaStore";
import { recordAuditLog } from "@/core/services/audit-log";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";

export class PrismaUnitKerjaKepalaStore implements IUnitKerjaKepalaStore {
  constructor(private readonly prisma: PrismaClient) {}

  findUnitKerjaAktif(unitKerjaId: string) {
    return this.prisma.unitKerja.findFirst({
      where: { id: unitKerjaId, deletedAt: null },
      select: { id: true, kepalaId: true },
    });
  }

  findKursiKepalaSatker(unitKerjaId: string) {
    return this.prisma.formasiJabatan.findFirst({
      where: {
        satkerId: unitKerjaId,
        deletedAt: null,
        jabatan: { kepalaSatker: true },
      },
      orderBy: { id: "asc" },
      select: { id: true },
    });
  }

  findPegawai(pegawaiId: string) {
    return this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { id: true, namaLengkap: true, status: true },
    });
  }

  findPenugasanKursi(formasiJabatanId: string) {
    return this.prisma.penugasanJabatan.findMany({
      where: { formasiJabatanId },
      select: { pegawaiId: true, tglMulai: true, tglSelesai: true },
    });
  }

  async tetapkanKepalaDenganAudit(
    unitKerjaId: string,
    kepalaId: string | null,
    audit: UnitKerjaKepalaAuditInput
  ): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.unitKerja.update({
          where: { id: unitKerjaId },
          data: { kepalaId },
        });
        await recordAuditLog(tx, {
          entity: "unit_kerja",
          entityId: unitKerjaId,
          ...audit,
        });
      })
    );
  }
}
