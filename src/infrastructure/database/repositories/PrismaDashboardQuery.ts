/**
 * Modul: Infrastructure: PrismaDashboardQuery.ts
 * Tanggung jawab: Implementasi Prisma dari port IDashboardQuery — seluruh
 * query baca dashboard.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { StatusPegawai, StatusUsulan } from "@/generated/prisma/enums";
import type {
  AktivitasAuditRow,
  AgendaPegawaiRow,
  EntityNamaRow,
  IDashboardQuery,
  PegawaiAgregatRow,
  PeriodeKpMendatangRow,
  SatkerRow,
} from "@/core/repositories/IDashboardQuery";

/** Masih bekerja: PENSIUN/PINDAH/NON_AKTIF tidak dihitung di dashboard. */
const MASIH_BEKERJA = [StatusPegawai.AKTIF, StatusPegawai.CUTI];

export class PrismaDashboardQuery implements IDashboardQuery {
  constructor(private readonly prisma: PrismaClient) {}

  // ── AktivitasTerakhir ───────────────────────────────────────────────────

  listAktivitasAudit(take: number): Promise<AktivitasAuditRow[]> {
    return this.prisma.auditLog.findMany({
      where: { entity: { in: ["ak_bulanan", "usulan_kp"] } },
      orderBy: { occurredAt: "desc" },
      take,
    });
  }

  async listNamaPegawaiAkBulanan(
    akBulananIds: string[]
  ): Promise<EntityNamaRow[]> {
    if (!akBulananIds.length) return [];
    const rows = await this.prisma.akBulanan.findMany({
      where: { id: { in: akBulananIds } },
      select: { id: true, pegawai: { select: { namaLengkap: true } } },
    });
    return rows.map((r) => ({ id: r.id, namaPegawai: r.pegawai.namaLengkap }));
  }

  async listNamaPegawaiUsulan(usulanIds: string[]): Promise<EntityNamaRow[]> {
    if (!usulanIds.length) return [];
    const rows = await this.prisma.usulanKenaikanPangkat.findMany({
      where: { id: { in: usulanIds } },
      select: { id: true, pegawai: { select: { namaLengkap: true } } },
    });
    return rows.map((r) => ({ id: r.id, namaPegawai: r.pegawai.namaLengkap }));
  }

  // ── AgendaKepegawaian ───────────────────────────────────────────────────

  listNamaPegawaiByIds(ids: string[], unitKerjaIds?: string[]) {
    if (!ids.length) return Promise.resolve([]);
    return this.prisma.pegawai.findMany({
      where: {
        id: { in: ids },
        ...(unitKerjaIds ? { unitKerjaId: { in: unitKerjaIds } } : {}),
      },
      select: { namaLengkap: true },
    });
  }

  listPegawaiAktifPensiun(
    unitKerjaIds?: string[]
  ): Promise<AgendaPegawaiRow[]> {
    return this.prisma.pegawai.findMany({
      // Hanya pegawai yang masih akan pensiun — yang sudah PENSIUN/PINDAH/
      // NON_AKTIF tidak relevan untuk agenda ke depan.
      where: {
        deletedAt: null,
        tanggalLahir: { not: null },
        status: { in: MASIH_BEKERJA },
        ...(unitKerjaIds ? { unitKerjaId: { in: unitKerjaIds } } : {}),
      },
      select: {
        namaLengkap: true,
        tanggalLahir: true,
        jenisJabatan: true,
        jenjangJabatan: { select: { nama: true } },
        unitKerja: { select: { name: true } },
      },
    });
  }

  async listPeriodeKpMendatang(
    rentang: { dari: Date; sampai: Date },
    unitKerjaIds?: string[]
  ): Promise<PeriodeKpMendatangRow[]> {
    const rows = await this.prisma.periodeKenaikanPangkat.findMany({
      where: {
        aktif: true,
        tanggalEfektif: { gte: rentang.dari, lte: rentang.sampai },
      },
      orderBy: { tanggalEfektif: "asc" },
      select: {
        nama: true,
        tanggalEfektif: true,
        _count: {
          select: {
            usulan: unitKerjaIds
              ? { where: { pegawai: { unitKerjaId: { in: unitKerjaIds } } } }
              : true,
          },
        },
      },
    });
    return rows.map(({ _count, ...periode }) => ({
      ...periode,
      jumlahUsulan: _count.usulan,
    }));
  }

  // ── NotifikasiRingkasan ─────────────────────────────────────────────────

  countPeriodeKpAktif() {
    return this.prisma.periodeKenaikanPangkat.count({ where: { aktif: true } });
  }

  countUsulanSiapVerifikasi(unitKerjaIds?: string[]) {
    return this.prisma.usulanKenaikanPangkat.count({
      where: {
        statusUsulan: StatusUsulan.SIAP_VERIFIKASI,
        // Konsisten dengan PrismaUsulanKpStore.findAll —
        // scoping KEPALA lewat relasi pegawai.unitKerjaId, sama definisi
        // "usulan menunggu" yang dipakai halaman /kepala/persetujuan.
        ...(unitKerjaIds && { pegawai: { unitKerjaId: { in: unitKerjaIds } } }),
      },
    });
  }

  // ── RingkasanStatistikSDM ───────────────────────────────────────────────

  listSatker(unitKerjaIds?: string[]): Promise<SatkerRow[]> {
    return this.prisma.unitKerja.findMany({
      where: {
        deletedAt: null,
        kodeBps: { not: null },
        ...(unitKerjaIds ? { id: { in: unitKerjaIds } } : {}),
      },
      select: { id: true, name: true, kodeBps: true, jenisSatker: true },
      orderBy: { kodeBps: "asc" },
    });
  }

  listPegawaiAgregat(unitKerjaIds?: string[]): Promise<PegawaiAgregatRow[]> {
    return this.prisma.pegawai.findMany({
      where: {
        deletedAt: null,
        status: { in: MASIH_BEKERJA },
        ...(unitKerjaIds ? { unitKerjaId: { in: unitKerjaIds } } : {}),
      },
      select: {
        unitKerjaId: true,
        jenisKelamin: true,
        statusKepegawaian: true,
        jenisJabatan: true,
        golongan: true,
        tanggalLahir: true,
        jabatan: true,
        jenjangJabatan: { select: { nama: true } },
      },
    });
  }
}
