/**
 * Modul: Infrastructure: PrismaKeanggotaanTimStore.ts
 * Tanggung jawab: Implementasi Prisma dari port IKeanggotaanTimStore —
 * mutasi keanggotaan tim + audit log dalam satu transaksi.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  GantiJabatanData,
  IKeanggotaanTimStore,
  KeanggotaanAuditInput,
  KeanggotaanCreateData,
} from "@/core/repositories/IKeanggotaanTimStore";
import { recordAuditLog } from "@/core/services/audit-log";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";

const BARIS_SELECT = {
  id: true,
  timKerjaId: true,
  unitKerjaId: true,
  pegawaiId: true,
  jabatanPenugasanId: true,
  sumber: true,
  tglMulai: true,
  tglSelesai: true,
  keterangan: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class PrismaKeanggotaanTimStore implements IKeanggotaanTimStore {
  constructor(private readonly prisma: PrismaClient) {}

  findTimUntukKeanggotaan(timKerjaId: string) {
    return this.prisma.timKerja.findFirst({
      where: { id: timKerjaId, deletedAt: null },
      select: {
        id: true,
        berlakuPadaJenisSatker: true,
        slot: { select: { jabatanPenugasanId: true } },
      },
    });
  }

  findPegawaiRingkas(pegawaiId: string) {
    return this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { id: true, unitKerjaId: true, status: true },
    });
  }

  findUnitSatker(unitKerjaId: string) {
    return this.prisma.unitKerja.findFirst({
      where: { id: unitKerjaId, deletedAt: null },
      select: { id: true, jenisSatker: true },
    });
  }

  findKeanggotaanAktif(timKerjaId: string, unitKerjaId: string, pegawaiId: string) {
    return this.prisma.keanggotaanTim.findFirst({
      where: { timKerjaId, unitKerjaId, pegawaiId, tglSelesai: null },
      select: { id: true },
    });
  }

  findBaris(keanggotaanId: string) {
    return this.prisma.keanggotaanTim.findFirst({
      where: { id: keanggotaanId },
      select: BARIS_SELECT,
    });
  }

  createDenganAudit(
    data: KeanggotaanCreateData,
    audit: KeanggotaanAuditInput
  ) {
    return withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        const row = await tx.keanggotaanTim.create({ data });
        await recordAuditLog(tx, {
          entity: "keanggotaan_tim",
          entityId: row.id,
          action: audit.action,
          actorId: audit.actorId,
          before: audit.before,
          after: audit.after,
          catatan: audit.catatan ?? null,
        });
        return row;
      })
    );
  }

  async tutupDenganAudit(
    keanggotaanId: string,
    data: { tglSelesai: Date; keterangan?: string | null },
    audit: KeanggotaanAuditInput
  ): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.keanggotaanTim.update({
          where: { id: keanggotaanId },
          data: {
            tglSelesai: data.tglSelesai,
            ...(data.keterangan !== undefined && {
              keterangan: data.keterangan,
            }),
          },
        });
        await recordAuditLog(tx, {
          entity: "keanggotaan_tim",
          entityId: keanggotaanId,
          action: audit.action,
          actorId: audit.actorId,
          before: audit.before,
          after: audit.after,
          catatan: audit.catatan ?? null,
        });
      })
    );
  }

  gantiJabatanDenganAudit(
    barisLamaId: string,
    data: GantiJabatanData,
    audit: Parameters<IKeanggotaanTimStore["gantiJabatanDenganAudit"]>[2]
  ) {
    return withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.keanggotaanTim.update({
          where: { id: barisLamaId },
          data: { tglSelesai: data.tglTutup },
        });
        await recordAuditLog(tx, {
          entity: "keanggotaan_tim",
          entityId: barisLamaId,
          action: "UPDATE",
          actorId: audit.actorId,
          before: audit.tutup.before,
          after: audit.tutup.after,
          catatan: audit.tutup.catatan,
        });

        const row = await tx.keanggotaanTim.create({ data: data.barisBaru });
        await recordAuditLog(tx, {
          entity: "keanggotaan_tim",
          entityId: row.id,
          action: "CREATE",
          actorId: audit.actorId,
          before: null,
          after: audit.buka.after,
          catatan: audit.buka.catatan,
        });
        return row;
      })
    );
  }
}
