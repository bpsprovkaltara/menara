/**
 * Modul: Implementasi Prisma IUsulanKpStore.
 * Tanggung jawab: Query baca untuk use case usulan KP dan mutasi usulan yang
 * menggabungkan update, riwayat status, dan audit log dalam satu transaksi.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  StatusDokumen,
  StatusUjiKompetensi,
  StatusUsulan,
} from "@/generated/prisma/enums";
import type {
  CreateUsulanDTO,
  IUsulanKpStore,
  UsulanAuditInput,
  UsulanKenaikanPangkatFilter,
  UsulanPatchData,
  UsulanStatusData,
  StatusRiwayatInput,
} from "@/core/repositories/IUsulanKpStore";
import { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";
import { recordAuditLog } from "@/core/services/audit-log";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";

const include = {
  golonganAwal: { select: { kode: true } },
  golonganTujuan: { select: { kode: true } },
  periode: { select: { nama: true } },
  pegawai: { select: { namaLengkap: true, nip: true } },
} as const;

function mapToEntity(raw: {
  id: string;
  pegawaiId: string;
  periodeId: string | null;
  golonganAwalId: string | null;
  golonganTujuanId: string | null;
  akSaatUsul: number;
  statusAk: boolean;
  statusDokumen: StatusDokumen;
  statusUjiKompetensi: StatusUjiKompetensi;
  statusUsulan: StatusUsulan;
  pegawaiNipSnapshot: string;
  pegawaiNamaSnapshot: string;
  golonganAwalKodeSnapshot: string | null;
  golonganTujuanKodeSnapshot: string | null;
  periodeNamaSnapshot: string | null;
  periodeTanggalEfektifSnapshot: Date | null;
  akFormulaVersion: string;
  computedAt: Date;
  catatanVerifikator: string | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  golonganAwal?: { kode: string } | null;
  golonganTujuan?: { kode: string } | null;
  periode?: { nama: string } | null;
  pegawai?: { namaLengkap: string; nip: string } | null;
}): UsulanKenaikanPangkat {
  return UsulanKenaikanPangkat.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    periodeId: raw.periodeId,
    golonganAwalId: raw.golonganAwalId,
    golonganTujuanId: raw.golonganTujuanId,
    akSaatUsul: raw.akSaatUsul,
    statusAk: raw.statusAk,
    statusDokumen: raw.statusDokumen,
    statusUjiKompetensi: raw.statusUjiKompetensi,
    statusUsulan: raw.statusUsulan,
    pegawaiNipSnapshot: raw.pegawaiNipSnapshot,
    pegawaiNamaSnapshot: raw.pegawaiNamaSnapshot,
    golonganAwalKodeSnapshot: raw.golonganAwalKodeSnapshot,
    golonganTujuanKodeSnapshot: raw.golonganTujuanKodeSnapshot,
    periodeNamaSnapshot: raw.periodeNamaSnapshot,
    periodeTanggalEfektifSnapshot: raw.periodeTanggalEfektifSnapshot,
    akFormulaVersion: raw.akFormulaVersion,
    computedAt: raw.computedAt,
    catatanVerifikator: raw.catatanVerifikator,
    createdBy: raw.createdBy,
    updatedBy: raw.updatedBy,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    golonganAwalKode: raw.golonganAwalKodeSnapshot ?? raw.golonganAwal?.kode ?? null,
    golonganTujuanKode: raw.golonganTujuanKodeSnapshot ?? raw.golonganTujuan?.kode ?? null,
    periodeNama: raw.periodeNamaSnapshot ?? raw.periode?.nama ?? null,
    pegawaiNama: raw.pegawaiNamaSnapshot ?? raw.pegawai?.namaLengkap ?? null,
    pegawaiNip: raw.pegawaiNipSnapshot ?? raw.pegawai?.nip ?? null,
  });
}

export class PrismaUsulanKpStore implements IUsulanKpStore {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<UsulanKenaikanPangkat | null> {
    const raw = await this.prisma.usulanKenaikanPangkat.findUnique({
      where: { id },
      include,
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: UsulanKenaikanPangkatFilter
  ): Promise<{ data: UsulanKenaikanPangkat[]; total: number }> {
    return withPrismaErrorMapping(() => {
      const { page = 1, limit = 20 } = filter;
      const skip = (page - 1) * limit;
      const where = {
        ...(filter.pegawaiId && { pegawaiId: filter.pegawaiId }),
        ...(filter.statusUsulan && { statusUsulan: filter.statusUsulan }),
        ...(filter.unitKerjaIds && {
          pegawai: { unitKerjaId: { in: filter.unitKerjaIds } },
        }),
      };
      return this.prisma.$transaction(async (tx) => {
        const rows = await tx.usulanKenaikanPangkat.findMany({
          where,
          include,
          orderBy: { createdAt: "desc" },
          skip,
          take: limit,
        });
        const total = await tx.usulanKenaikanPangkat.count({ where });
        return { data: rows.map(mapToEntity), total };
      });
    });
  }

  async countActive(pegawaiId: string): Promise<number> {
    return this.prisma.usulanKenaikanPangkat.count({
      where: {
        pegawaiId,
        statusUsulan: { in: ["DRAFT", "SIAP_VERIFIKASI", "SIAP_USUL"] },
      },
    });
  }

  async create(dto: CreateUsulanDTO): Promise<UsulanKenaikanPangkat> {
    return withPrismaErrorMapping(async () => {
      const raw = await this.prisma.usulanKenaikanPangkat.create({
        data: {
          id: dto.id,
          pegawaiId: dto.pegawaiId,
          periodeId: dto.periodeId,
          golonganAwalId: dto.golonganAwalId,
          golonganTujuanId: dto.golonganTujuanId,
          akSaatUsul: dto.akSaatUsul,
          statusAk: dto.statusAk,
          statusDokumen: dto.statusDokumen,
          statusUjiKompetensi: dto.statusUjiKompetensi,
          statusUsulan: dto.statusUsulan,
          pegawaiNipSnapshot: dto.pegawaiNipSnapshot,
          pegawaiNamaSnapshot: dto.pegawaiNamaSnapshot,
          golonganAwalKodeSnapshot: dto.golonganAwalKodeSnapshot,
          golonganTujuanKodeSnapshot: dto.golonganTujuanKodeSnapshot,
          periodeNamaSnapshot: dto.periodeNamaSnapshot,
          periodeTanggalEfektifSnapshot: dto.periodeTanggalEfektifSnapshot,
          akFormulaVersion: dto.akFormulaVersion,
          computedAt: dto.computedAt,
          catatanVerifikator: dto.catatanVerifikator,
          createdBy: dto.createdBy,
        },
        include,
      });
      return mapToEntity(raw);
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.usulanKenaikanPangkat.delete({ where: { id } });
  }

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
  ): Promise<UsulanKenaikanPangkat> {
    return withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        const raw = await tx.usulanKenaikanPangkat.update({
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
          include,
        });
        await recordAuditLog(tx, {
          entity: "usulan_kp",
          entityId: usulanId,
          action: audit.action,
          actorId: audit.actorId,
          before: audit.before,
          after: audit.after,
        });
        return mapToEntity(raw);
      })
    );
  }

  async ubahStatusDenganRiwayatAudit(
    usulanId: string,
    expectedFromStatus: StatusUsulan,
    data: UsulanStatusData,
    riwayat: StatusRiwayatInput | null,
    audit: UsulanAuditInput
  ): Promise<UsulanKenaikanPangkat | null> {
    return withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        // Tulis kondisional pada status sumber — menutup celah
        // baca-validasi-tulis: bila status sudah bergeser konkuren, tidak ada
        // baris yang tertulis dan pemanggil memetakan `null` jadi konflik.
        const hasil = await tx.usulanKenaikanPangkat.updateMany({
          where: { id: usulanId, statusUsulan: expectedFromStatus },
          data: {
            statusUsulan: data.statusUsulan,
            akSaatUsul: data.akSaatUsul,
            statusAk: data.statusAk,
            ...(data.catatanVerifikator !== undefined && {
              catatanVerifikator: data.catatanVerifikator,
            }),
            updatedBy: data.updatedBy,
            // updateMany: tulis eksplisit agar tidak bergantung pada @updatedAt.
            updatedAt: new Date(),
          },
        });
        if (hasil.count === 0) return null;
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
        const raw = await tx.usulanKenaikanPangkat.findUnique({
          where: { id: usulanId },
          include,
        });
        return raw ? mapToEntity(raw) : null;
      })
    );
  }
}
