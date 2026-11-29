/**
 * Modul: PrismaJabatanKabagUmumStore
 * Tanggung jawab: Implementasi port IJabatanKabagUmumStore — prasyarat
 * penunjukan jabatan Kepala Bagian Umum + mutasi kolom dan audit satu transaksi.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IJabatanKabagUmumStore,
  JabatanKabagUmumAuditInput,
} from "@/core/repositories/IJabatanKabagUmumStore";
import { recordAuditLog } from "@/core/services/audit-log";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";

export class PrismaJabatanKabagUmumStore implements IJabatanKabagUmumStore {
  constructor(private readonly prisma: PrismaClient) {}

  findUnitKerjaAktif(unitKerjaId: string) {
    return this.prisma.unitKerja.findFirst({
      where: { id: unitKerjaId, deletedAt: null },
      select: { id: true, jenisSatker: true, jabatanKabagUmumId: true },
    });
  }

  findJabatan(jabatanId: string) {
    return this.prisma.jabatan.findUnique({
      where: { id: jabatanId },
      select: { id: true, aktif: true },
    });
  }

  async tetapkanDenganAudit(
    unitKerjaId: string,
    jabatanId: string | null,
    audit: JabatanKabagUmumAuditInput
  ): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.unitKerja.update({
          where: { id: unitKerjaId },
          data: { jabatanKabagUmumId: jabatanId },
        });
        await recordAuditLog(tx, { entity: "unit_kerja", entityId: unitKerjaId, ...audit });
      })
    );
  }
}
