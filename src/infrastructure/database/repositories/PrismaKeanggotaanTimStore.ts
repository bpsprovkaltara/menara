/**
 * Modul: Infrastructure: PrismaKeanggotaanTimStore.ts
 * Tanggung jawab: Implementasi Prisma dari port IKeanggotaanTimStore —
 * mutasi keanggotaan tim + audit log dalam satu transaksi.
 */

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type {
  GantiJabatanData,
  IKeanggotaanTimStore,
  KeanggotaanAuditInput,
  KeanggotaanCreateData,
} from "@/core/repositories/IKeanggotaanTimStore";
import { recordAuditLog } from "@/core/services/audit-log";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { nilaiKelayakanKetuaTim } from "@/core/services/kelayakan-ketua-tim";
import { ConflictError } from "@/core/errors/domain-error";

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

async function pastikanKetuaTimOrganikTersedia(
  tx: Prisma.TransactionClient,
  data: Pick<
    KeanggotaanCreateData,
    | "timKerjaId"
    | "unitKerjaId"
    | "pegawaiId"
    | "jabatanPenugasanId"
    | "tglMulai"
  >,
): Promise<void> {
  const tim = await tx.timKerja.findFirst({
    where: { id: data.timKerjaId, deletedAt: null },
    select: {
      jabatanKetuaId: true,
      jabatanKetua: { select: { nama: true } },
      slot: {
        where: { jabatanPenugasanId: data.jabatanPenugasanId },
        select: { jabatanPenugasan: { select: { kode: true } } },
      },
    },
  });
  if (
    tim?.jabatanKetuaId === null ||
    tim?.jabatanKetuaId === undefined ||
    tim.slot[0]?.jabatanPenugasan.kode !== "KETUA"
  ) {
    return;
  }

  const lockKey = `ketua-tim:${data.timKerjaId}:${data.unitKerjaId}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;

  const [pegawai, ketuaAktifLain] = await Promise.all([
    tx.pegawai.findFirst({
      where: { id: data.pegawaiId, deletedAt: null },
      select: { status: true, unitKerjaId: true, jabatanId: true },
    }),
    tx.keanggotaanTim.findFirst({
      where: {
        timKerjaId: data.timKerjaId,
        unitKerjaId: data.unitKerjaId,
        pegawaiId: { not: data.pegawaiId },
        tglMulai: { lte: data.tglMulai },
        OR: [{ tglSelesai: null }, { tglSelesai: { gte: data.tglMulai } }],
        jabatanPenugasan: { kode: "KETUA", deletedAt: null },
      },
      select: { id: true },
    }),
  ]);

  const alasan = pegawai
    ? nilaiKelayakanKetuaTim(
        tim,
        { unitKerjaId: data.unitKerjaId, peranKetua: true },
        pegawai,
        ketuaAktifLain !== null,
      )
    : ["TIDAK_AKTIF" as const];
  if (alasan.length > 0) {
    const namaJabatan =
      tim.jabatanKetua?.nama ?? "jabatan ketua yang ditetapkan di katalog";
    throw new ConflictError(
      `Ketua tim organik harus pegawai aktif dari satker yang sama, menjabat ${namaJabatan}, dan belum ada ketua aktif lain`,
    );
  }
}

export class PrismaKeanggotaanTimStore implements IKeanggotaanTimStore {
  constructor(private readonly prisma: PrismaClient) {}

  async findTimUntukKeanggotaan(timKerjaId: string) {
    const row = await this.prisma.timKerja.findFirst({
      where: { id: timKerjaId, deletedAt: null },
      select: {
        id: true,
        jabatanKetuaId: true,
        jabatanKetua: { select: { nama: true } },
        berlakuPadaJenisSatker: true,
        slot: {
          select: {
            jabatanPenugasanId: true,
            jabatanPenugasan: { select: { kode: true } },
          },
        },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      jabatanKetuaId: row.jabatanKetuaId,
      jabatanKetuaNama: row.jabatanKetua?.nama ?? null,
      berlakuPadaJenisSatker: row.berlakuPadaJenisSatker,
      slot: row.slot.map((item) => ({
        jabatanPenugasanId: item.jabatanPenugasanId,
        kode: item.jabatanPenugasan.kode,
      })),
    };
  }

  findPegawaiRingkas(pegawaiId: string) {
    return this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { id: true, unitKerjaId: true, status: true, jabatanId: true },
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
        await pastikanKetuaTimOrganikTersedia(tx, data);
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
        await pastikanKetuaTimOrganikTersedia(tx, data.barisBaru);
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
