import type { IPetaJabatanRepository } from "@/core/repositories/IPetaJabatanRepository";
import { StatusPegawai, type PrismaClient } from "@/generated/prisma/client";
import abkFixture from "../../../../prisma/seed-data/kepka-182-abk.json";

interface AbkConflictFixture {
  nip: string;
  kodeBpsSumber: string;
  namaJabatanSumber: string;
}

const ABK_CONFLICTS =
  (
    abkFixture as unknown as {
      conflicts?: AbkConflictFixture[];
    }
  ).conflicts ?? [];

export class PrismaPetaJabatanRepository implements IPetaJabatanRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findTahunTersedia(): Promise<number[]> {
    const rows = await this.prisma.kebutuhanPegawai.findMany({
      distinct: ["tahun"],
      select: { tahun: true },
      orderBy: { tahun: "asc" },
    });
    return rows.map((row) => row.tahun);
  }

  async loadSnapshot(tahun: number) {
    const [satker, formasi, pegawai, jenjang, kebutuhan, penugasan] =
      await this.prisma.$transaction(async (tx) => {
      const satker = await tx.unitKerja.findMany({
        where: {
          deletedAt: null,
          OR: [
            { kodeBps: { not: null } },
            { pegawai: { some: { status: StatusPegawai.AKTIF, deletedAt: null } } },
          ],
        },
        select: {
          id: true,
          kodeBps: true,
          name: true,
          formasiKepalaId: true,
          kepalaId: true,
        },
        orderBy: [{ kodeBps: "asc" }, { name: "asc" }],
      });
      const formasi = await tx.formasiJabatan.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          satkerId: true,
          namaJabatan: true,
          jenisJabatan: true,
          jenjangJabatanId: true,
        },
        orderBy: { namaJabatan: "asc" },
      });
      const pegawai = await tx.pegawai.findMany({
        where: { status: StatusPegawai.AKTIF, deletedAt: null },
        select: {
          id: true,
          unitKerjaId: true,
          namaLengkap: true,
          nip: true,
          jabatan: true,
          statusKepegawaian: true,
          tanggalLahir: true,
          jenisJabatan: true,
          jenjangJabatanId: true,
        },
        orderBy: { namaLengkap: "asc" },
      });
      const jenjang = await tx.jenjangJabatan.findMany({
        select: { id: true, nama: true },
        orderBy: [{ kategori: "asc" }, { koefisienTahunan: "asc" }],
      });
      const kebutuhan = await tx.kebutuhanPegawai.findMany({
        where: { tahun },
        select: { formasiJabatanId: true, kebutuhan: true, existing: true },
      });
      const penugasan = await tx.penugasanJabatan.findMany({
        select: {
          id: true,
          formasiJabatanId: true,
          pegawaiId: true,
          statusPengisian: true,
          tglMulai: true,
          tglSelesai: true,
        },
      });
      return [satker, formasi, pegawai, jenjang, kebutuhan, penugasan] as const;
    }, { isolationLevel: "RepeatableRead" });

    const jenjangById = new Map(jenjang.map((row) => [row.id, row.nama]));
    const kebutuhanByFormasi = new Map(
      kebutuhan.map((row) => [row.formasiJabatanId, row])
    );
    const penugasanByFormasi = Map.groupBy(
      penugasan,
      (row) => row.formasiJabatanId
    );

    return {
      satker: satker.map((row) => ({
        id: row.id,
        kode: row.kodeBps,
        nama: row.name,
        formasiKepalaId: row.formasiKepalaId,
        kepalaId: row.kepalaId,
      })),
      jenjang: jenjang.map((row) => ({ id: row.id, nama: row.nama })),
      formasi: formasi.map((row) => ({
        id: row.id,
        satkerId: row.satkerId,
        namaJabatan: row.namaJabatan,
        jenisJabatan: row.jenisJabatan,
        jenjangJabatanId: row.jenjangJabatanId,
        jenjangJabatan: row.jenjangJabatanId
          ? jenjangById.get(row.jenjangJabatanId) ?? null
          : null,
        kebutuhan: kebutuhanByFormasi.get(row.id)?.kebutuhan ?? 0,
        existing: kebutuhanByFormasi.get(row.id)?.existing ?? 0,
        adaKebutuhanTahunIni: kebutuhanByFormasi.has(row.id),
        penugasan: (penugasanByFormasi.get(row.id) ?? []).map((item) => ({
          id: item.id,
          pegawaiId: item.pegawaiId,
          statusPengisian: item.statusPengisian,
          tglMulai: item.tglMulai,
          tglSelesai: item.tglSelesai,
        })),
      })),
      pegawai: pegawai.map((row) => ({
        id: row.id,
        unitKerjaId: row.unitKerjaId,
        namaLengkap: row.namaLengkap,
        nip: row.nip,
        jabatan: row.jabatan,
        statusKepegawaian: row.statusKepegawaian,
        tanggalLahir: row.tanggalLahir,
        jenisJabatan: row.jenisJabatan,
        jenjangJabatan: row.jenjangJabatanId
          ? (jenjangById.get(row.jenjangJabatanId) ?? null)
          : null,
      })),
      conflicts: ABK_CONFLICTS.map((row) => ({
        nip: row.nip,
        kodeBpsSumber: row.kodeBpsSumber,
        namaJabatanSumber: row.namaJabatanSumber,
      })),
    };
  }
}
