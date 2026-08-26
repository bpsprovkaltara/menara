import type {
  IPetaJabatanRepository,
  PetaJabatanSnapshot,
  PetaJabatanBaseline,
  KebutuhanPegawaiSnapshot,
  PetaJabatanFormasiSnapshot,
} from "@/core/repositories/IPetaJabatanRepository";
import { StatusPegawai, type Prisma, type PrismaClient } from "@/generated/prisma/client";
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

type SatkerRow = {
  id: string;
  kodeBps: string | null;
  name: string;
  formasiKepalaId: string | null;
  kepalaId: string | null;
};
type FormasiRow = {
  id: string;
  satkerId: string;
  namaJabatan: string;
  jenisJabatan: import("@/generated/prisma/client").JenisJabatan;
  jenjangJabatanId: string | null;
};
type PegawaiRow = {
  id: string;
  unitKerjaId: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  statusKepegawaian: import("@/generated/prisma/client").StatusKepegawaian | null;
  tanggalLahir: Date | null;
  jenisJabatan: import("@/generated/prisma/client").JenisJabatan;
  jenjangJabatanId: string | null;
};
type JenjangRow = { id: string; nama: string };
type KebutuhanRow = { formasiJabatanId: string; kebutuhan: number; existing: number };
type PenugasanRow = {
  id: string;
  formasiJabatanId: string;
  pegawaiId: string;
  statusPengisian: import("@/generated/prisma/client").StatusPengisian;
  tglMulai: Date | null;
  tglSelesai: Date | null;
};

interface BaselineCore {
  satker: SatkerRow[];
  formasi: FormasiRow[];
  pegawai: PegawaiRow[];
  jenjang: JenjangRow[];
  penugasan: PenugasanRow[];
}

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

  private async fetchBaselineCore(
    tx: Prisma.TransactionClient,
    satkerFilter?: { satkerId?: string; satkerIds?: string[] }
  ): Promise<BaselineCore> {
    const [satker, formasi, pegawai, jenjang, penugasan] = await Promise.all([
      tx.unitKerja.findMany({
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
      }),
      tx.formasiJabatan.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          satkerId: true,
          namaJabatan: true,
          jenisJabatan: true,
          jenjangJabatanId: true,
        },
        orderBy: { namaJabatan: "asc" },
      }),
      tx.pegawai.findMany({
        where: {
          status: StatusPegawai.AKTIF,
          deletedAt: null,
          ...(satkerFilter?.satkerId
            ? { unitKerjaId: satkerFilter.satkerId }
            : {}),
          ...(satkerFilter?.satkerIds
            ? { unitKerjaId: { in: satkerFilter.satkerIds } }
            : {}),
        },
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
      }),
      tx.jenjangJabatan.findMany({
        select: { id: true, nama: true },
        orderBy: [{ kategori: "asc" }, { koefisienTahunan: "asc" }],
      }),
      tx.penugasanJabatan.findMany({
        select: {
          id: true,
          formasiJabatanId: true,
          pegawaiId: true,
          statusPengisian: true,
          tglMulai: true,
          tglSelesai: true,
        },
      }),
    ]);
    return { satker, formasi, pegawai, jenjang, penugasan };
  }

  private async fetchKebutuhan(
    tx: Prisma.TransactionClient,
    tahun: number
  ): Promise<KebutuhanRow[]> {
    return tx.kebutuhanPegawai.findMany({
      where: { tahun },
      select: { formasiJabatanId: true, kebutuhan: true, existing: true },
    });
  }

  private buildBaseline(core: BaselineCore): PetaJabatanBaseline {
    const jenjangById = new Map(core.jenjang.map((row) => [row.id, row.nama]));
    const penugasanByFormasi = Map.groupBy(
      core.penugasan,
      (row) => row.formasiJabatanId
    );
    return {
      satker: core.satker.map((row) => ({
        id: row.id,
        kode: row.kodeBps,
        nama: row.name,
        formasiKepalaId: row.formasiKepalaId,
        kepalaId: row.kepalaId,
      })),
      jenjang: core.jenjang.map((row) => ({ id: row.id, nama: row.nama })),
      formasi: core.formasi.map((row) => ({
        id: row.id,
        satkerId: row.satkerId,
        namaJabatan: row.namaJabatan,
        jenisJabatan: row.jenisJabatan,
        jenjangJabatanId: row.jenjangJabatanId,
        jenjangJabatan: row.jenjangJabatanId
          ? jenjangById.get(row.jenjangJabatanId) ?? null
          : null,
        penugasan: (penugasanByFormasi.get(row.id) ?? []).map((item) => ({
          id: item.id,
          pegawaiId: item.pegawaiId,
          statusPengisian: item.statusPengisian,
          tglMulai: item.tglMulai,
          tglSelesai: item.tglSelesai,
        })),
      })),
      pegawai: core.pegawai.map((row) => ({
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

  private buildSnapshot(
    core: BaselineCore,
    kebutuhan: KebutuhanRow[]
  ): PetaJabatanSnapshot {
    const baseline = this.buildBaseline(core);
    const kebutuhanByFormasi = new Map(
      kebutuhan.map((row) => [row.formasiJabatanId, row])
    );
    const formasi: PetaJabatanFormasiSnapshot[] = baseline.formasi.map((row) => ({
      ...row,
      kebutuhan: kebutuhanByFormasi.get(row.id)?.kebutuhan ?? 0,
      existing: kebutuhanByFormasi.get(row.id)?.existing ?? 0,
      adaKebutuhanTahunIni: kebutuhanByFormasi.has(row.id),
    }));
    return {
      satker: baseline.satker,
      jenjang: baseline.jenjang,
      formasi,
      pegawai: baseline.pegawai,
      conflicts: baseline.conflicts,
    };
  }

  async loadSnapshot(tahun: number): Promise<PetaJabatanSnapshot> {
    const [core, kebutuhan] = await this.prisma.$transaction(async (tx) => {
      const core = await this.fetchBaselineCore(tx);
      const kebutuhan = await this.fetchKebutuhan(tx, tahun);
      return [core, kebutuhan] as const;
    }, { isolationLevel: "RepeatableRead" });
    return this.buildSnapshot(core, kebutuhan);
  }

  async loadBaseline(): Promise<PetaJabatanBaseline> {
    const core = await this.prisma.$transaction(async (tx) => {
      return this.fetchBaselineCore(tx);
    }, { isolationLevel: "RepeatableRead" });
    return this.buildBaseline(core);
  }

  async loadKebutuhanForYear(tahun: number): Promise<KebutuhanPegawaiSnapshot> {
    const kebutuhan = await this.prisma.$transaction(async (tx) => {
      return this.fetchKebutuhan(tx, tahun);
    }, { isolationLevel: "RepeatableRead" });
    return {
      byFormasiId: new Map(
        kebutuhan.map((row) => [
          row.formasiJabatanId,
          {
            kebutuhan: row.kebutuhan,
            existing: row.existing,
            adaKebutuhanTahunIni: true,
          },
        ])
      ),
    };
  }
}
