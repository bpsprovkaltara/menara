/**
 * Modul: Implementasi Prisma IUsulanKpStore.
 * Tanggung jawab: Query baca untuk use case usulan KP dan mutasi usulan yang
 * menggabungkan update, riwayat status, dan audit log dalam satu transaksi.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IUsulanKpStore,
  UsulanAuditInput,
  UsulanPatchData,
  UsulanStatusData,
  StatusRiwayatInput,
} from "@/core/repositories/IUsulanKpStore";
import { recordAuditLog } from "@/core/services/audit-log";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";

export class PrismaUsulanKpStore implements IUsulanKpStore {
  constructor(private readonly prisma: PrismaClient) {}

  async findPegawaiUntukUsulan(pegawaiId: string) {
    const pegawai = await this.prisma.pegawai.findUnique({
      where: { id: pegawaiId, deletedAt: null },
      select: {
        nip: true,
        namaLengkap: true,
        golonganId: true,
        golongan: true,
      },
    });
    if (!pegawai) return null;
    return {
      nip: pegawai.nip,
      namaLengkap: pegawai.namaLengkap,
      golonganId: pegawai.golonganId,
      golonganKode: pegawai.golongan,
    };
  }

  async findUnitKerjaPegawai(pegawaiId: string) {
    const pegawai = await this.prisma.pegawai.findUnique({
      where: { id: pegawaiId },
      select: { unitKerjaId: true },
    });
    return pegawai?.unitKerjaId ?? null;
  }

  async findGolongan(id: string) {
    return (
      (await this.prisma.golongan.findUnique({
        where: { id },
        select: { id: true, kode: true, batasAtas: true },
      })) ?? null
    );
  }

  async findNextGolongan(batasAtasGte: number, notId: string) {
    return (
      (await this.prisma.golongan.findFirst({
        where: {
          jenis: "PNS",
          batasBawah: { gte: batasAtasGte },
          id: { not: notId },
        },
        select: { id: true, kode: true },
        orderBy: { batasBawah: "asc" },
      })) ?? null
    );
  }

  async findJenjangAkFungsional(golonganKode: string) {
    const row = await this.prisma.akFungsional.findFirst({
      where: { golongan: golonganKode },
      select: { jenjang: true },
    });
    return row?.jenjang ?? null;
  }

  async findPeriodeAktif() {
    return this.prisma.periodeKenaikanPangkat.findMany({
      where: { aktif: true },
      select: { id: true, tahun: true, tanggalEfektif: true, nama: true },
    });
  }

  async findPeriode(id: string) {
    return (
      (await this.prisma.periodeKenaikanPangkat.findUnique({
        where: { id },
        select: { nama: true, tanggalEfektif: true },
      })) ?? null
    );
  }

  async findLatestTargetAkSnapshot(pegawaiId: string) {
    const row = await this.prisma.penetapanPak.findFirst({
      where: { pegawaiId },
      orderBy: { periodeAkhir: "desc" },
      select: { targetAkSnapshot: true },
    });
    return row?.targetAkSnapshot ?? null;
  }

  async findLatestPakSampai(pegawaiId: string, sampai: Date) {
    return (
      (await this.prisma.penetapanPak.findFirst({
        where: { pegawaiId, periodeAkhir: { lte: sampai } },
        orderBy: { periodeAkhir: "desc" },
        select: {
          periodeAkhir: true,
          nilaiPakLama: true,
          nilaiAkIntegrasi: true,
          nilaiAkKumulatif: true,
          targetAkSnapshot: true,
          koefisienTahunanSnapshot: true,
          golonganKodeSnapshot: true,
          jenjangNamaSnapshot: true,
        },
      })) ?? null
    );
  }

  async findAkBulananSetelah(pegawaiId: string, tahun: number, bulanMulai: number) {
    return this.prisma.akBulanan.findMany({
      where: { pegawaiId, tahun, bulan: { gte: bulanMulai } },
      select: { akFinal: true },
    });
  }

  async countPenetapanPak(pegawaiId: string) {
    return this.prisma.penetapanPak.count({ where: { pegawaiId } });
  }

  async updateDenganAudit(
    usulanId: string,
    data: UsulanPatchData,
    audit: UsulanAuditInput
  ): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.usulanKenaikanPangkat.update({
          where: { id: usulanId },
          data: {
            ...(data.periodeId !== undefined && { periodeId: data.periodeId }),
            ...(data.golonganAwalId !== undefined && { golonganAwalId: data.golonganAwalId }),
            ...(data.golonganTujuanId !== undefined && {
              golonganTujuanId: data.golonganTujuanId,
            }),
            ...(data.akSaatUsul !== undefined && { akSaatUsul: data.akSaatUsul }),
            ...(data.statusAk !== undefined && { statusAk: data.statusAk }),
            ...(data.statusDokumen !== undefined && { statusDokumen: data.statusDokumen }),
            ...(data.statusUjiKompetensi !== undefined && {
              statusUjiKompetensi: data.statusUjiKompetensi,
            }),
            ...(data.statusUsulan !== undefined && { statusUsulan: data.statusUsulan }),
            ...(data.catatanVerifikator !== undefined && {
              catatanVerifikator: data.catatanVerifikator,
            }),
            ...(data.updatedBy !== undefined && { updatedBy: data.updatedBy }),
          },
        });
        await recordAuditLog(tx, {
          entity: "usulan_kp",
          entityId: usulanId,
          action: audit.action,
          actorId: audit.actorId,
          before: audit.before,
          after: audit.after,
        });
      })
    );
  }

  async ubahStatusDenganRiwayatAudit(
    usulanId: string,
    data: UsulanStatusData,
    riwayat: StatusRiwayatInput | null,
    audit: UsulanAuditInput
  ): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.usulanKenaikanPangkat.update({
          where: { id: usulanId },
          data: {
            statusUsulan: data.statusUsulan,
            akSaatUsul: data.akSaatUsul,
            statusAk: data.statusAk,
            ...(data.catatanVerifikator !== undefined && {
              catatanVerifikator: data.catatanVerifikator,
            }),
            updatedBy: data.updatedBy,
          },
        });
        if (riwayat) {
          await tx.usulanStatusHistory.create({
            data: {
              usulanId,
              fromStatus: riwayat.fromStatus,
              toStatus: riwayat.toStatus,
              actorId: riwayat.actorId,
              catatan: riwayat.catatan,
            },
          });
        }
        await recordAuditLog(tx, {
          entity: "usulan_kp",
          entityId: usulanId,
          action: audit.action,
          actorId: audit.actorId,
          before: audit.before,
          after: audit.after,
        });
      })
    );
  }
}
