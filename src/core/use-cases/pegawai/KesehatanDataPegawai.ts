import type { DomainError } from "@/core/errors/domain-error";
import type { PetaJabatanResult } from "@/core/use-cases/abk/PetaJabatan";
import { PetaJabatan } from "@/core/use-cases/abk/PetaJabatan";
import { PrismaPetaJabatanRepository } from "@/infrastructure/database/repositories/PrismaPetaJabatanRepository";
import {
  JenisJabatan,
  StatusPegawai,
  type Prisma,
  type PrismaClient,
} from "@/generated/prisma/client";
import { ok, type Result } from "@/shared-kernel/result";

export type ModulKesehatanData = "MASTER" | "ABK" | "PAK" | "MUTASI_TB" | "AKUN";
export type StatusKesehatanData = "SIAP" | "PERLU_DATA" | "PERLU_AKSI";

export interface KesehatanDataPegawaiFilter {
  tahun?: number;
  satkerId?: string;
  search?: string;
  modul?: ModulKesehatanData;
  status?: StatusKesehatanData;
  page?: number;
  limit?: number;
}

export interface KesehatanDataPegawaiRow {
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  satkerId: string;
  satkerNama: string;
  masterStatus: StatusKesehatanData;
  abkStatus: StatusKesehatanData;
  pakStatus: StatusKesehatanData;
  mutasiTbStatus: StatusKesehatanData;
  akunStatus: StatusKesehatanData;
  issues: Array<{ modul: ModulKesehatanData; message: string }>;
}

export interface KesehatanDataPegawaiResult {
  tahun: number;
  summary: {
    total: number;
    masterSiap: number;
    abkSiap: number;
    pakSiap: number;
    mutasiTbSiap: number;
    akunSiap: number;
  };
  rows: KesehatanDataPegawaiRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

type PegawaiHealthRow = Prisma.PegawaiGetPayload<{
  include: {
    unitKerja: { select: { name: true } };
    jenjangJabatan: { select: { nama: true } };
    golonganRef: { select: { kode: true } };
    profilPengembangan: { select: { id: true } };
    userAkun: { select: { id: true; isActive: true; deletedAt: true } };
    _count: {
      select: {
        penetapanPak: true;
        akBulanan: true;
      };
    };
  };
}>;

type PetaJabatanLoader = (tahun: number) => Promise<PetaJabatanResult>;

const DEFAULT_LIMIT = 20;

function normalizePage(value: number | undefined): number {
  return Number.isInteger(value) && value && value > 0 ? value : 1;
}

function normalizeLimit(value: number | undefined): number {
  return Number.isInteger(value) && value && value > 0 && value <= 100
    ? value
    : DEFAULT_LIMIT;
}

function selectedStatus(
  row: KesehatanDataPegawaiRow,
  modul: ModulKesehatanData
): StatusKesehatanData {
  if (modul === "MASTER") return row.masterStatus;
  if (modul === "ABK") return row.abkStatus;
  if (modul === "PAK") return row.pakStatus;
  if (modul === "MUTASI_TB") return row.mutasiTbStatus;
  return row.akunStatus;
}

function abkStatusByEmployee(result: PetaJabatanResult): Map<string, StatusKesehatanData> {
  const statuses = new Map<string, StatusKesehatanData>();
  for (const satker of result.satker) {
    for (const formasi of satker.formasi) {
      for (const pegawai of formasi.pegawai) statuses.set(pegawai.id, "SIAP");
    }
    for (const pegawai of satker.tugasBelajar) statuses.set(pegawai.id, "SIAP");
    for (const pegawai of satker.belumTerpetakan) statuses.set(pegawai.id, "PERLU_DATA");
    for (const pegawai of satker.statusTidakLengkap) statuses.set(pegawai.id, "PERLU_DATA");
    for (const pegawai of satker.konflik) statuses.set(pegawai.id, "PERLU_AKSI");
  }
  return statuses;
}

function buildRow(
  pegawai: PegawaiHealthRow,
  abkStatus: StatusKesehatanData,
  tahun: number
): KesehatanDataPegawaiRow {
  const issues: KesehatanDataPegawaiRow["issues"] = [];

  if (!pegawai.golonganId || !pegawai.golonganRef) {
    issues.push({ modul: "MASTER", message: "Referensi golongan belum terhubung." });
  }
  if (pegawai.jenisJabatan === JenisJabatan.FUNGSIONAL && !pegawai.jenjangJabatanId) {
    issues.push({ modul: "MASTER", message: "Jenjang jabatan fungsional belum diisi." });
  }
  if (!pegawai.tmtCpns) {
    issues.push({ modul: "MASTER", message: "TMT CPNS belum diisi." });
  }
  if (!pegawai.tmtGolongan) {
    issues.push({ modul: "MASTER", message: "TMT golongan belum diisi." });
  }
  if (!pegawai.tmtJabatan) {
    issues.push({ modul: "MASTER", message: "TMT jabatan belum diisi." });
  }

  if (abkStatus === "PERLU_DATA") {
    issues.push({ modul: "ABK", message: "Pegawai belum terpetakan ke formasi ABK." });
  }
  if (abkStatus === "PERLU_AKSI") {
    issues.push({ modul: "ABK", message: "Pegawai memiliki konflik pemetaan ABK." });
  }

  const hasPak = pegawai._count.penetapanPak > 0;
  const akMonths = pegawai._count.akBulanan;
  let pakStatus: StatusKesehatanData = "SIAP";
  if (!hasPak) {
    pakStatus = "PERLU_DATA";
    issues.push({ modul: "PAK", message: "Penetapan PAK belum ada." });
  } else if (akMonths < 12) {
    pakStatus = "PERLU_DATA";
    issues.push({
      modul: "PAK",
      message: `AK bulanan ${tahun} baru terisi ${akMonths}/12 bulan.`,
    });
  }

  const mutasiTbStatus: StatusKesehatanData = pegawai.profilPengembangan
    ? "SIAP"
    : "PERLU_DATA";
  if (!pegawai.profilPengembangan) {
    issues.push({
      modul: "MUTASI_TB",
      message: "Profil pengembangan belum diisi.",
    });
  }

  const activeAccount = pegawai.userAkun?.deletedAt ? null : pegawai.userAkun;
  const akunStatus: StatusKesehatanData = !activeAccount
    ? "PERLU_DATA"
    : activeAccount.isActive
      ? "SIAP"
      : "PERLU_AKSI";
  if (!activeAccount) {
    issues.push({ modul: "AKUN", message: "Akun pengguna belum dibuat." });
  } else if (!activeAccount.isActive) {
    issues.push({ modul: "AKUN", message: "Akun pengguna sedang dinonaktifkan." });
  }

  const masterStatus: StatusKesehatanData = issues.some(
    (issue) => issue.modul === "MASTER"
  )
    ? "PERLU_DATA"
    : "SIAP";

  return {
    pegawaiId: pegawai.id,
    namaLengkap: pegawai.namaLengkap,
    nip: pegawai.nip,
    jabatan: pegawai.jabatan,
    satkerId: pegawai.unitKerjaId,
    satkerNama: pegawai.unitKerja.name,
    masterStatus,
    abkStatus,
    pakStatus,
    mutasiTbStatus,
    akunStatus,
    issues,
  };
}

export class KesehatanDataPegawai {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly loadPetaJabatan: PetaJabatanLoader = async (tahun) => {
      const result = await new PetaJabatan(
        new PrismaPetaJabatanRepository(prisma)
      ).execute({ tahun, allSatker: true });
      if (!result.ok) throw result.error;
      return result.value;
    }
  ) {}

  async execute(
    filter: KesehatanDataPegawaiFilter = {}
  ): Promise<Result<KesehatanDataPegawaiResult, DomainError>> {
    const tahun = filter.tahun ?? new Date().getFullYear();
    const page = normalizePage(filter.page);
    const limit = normalizeLimit(filter.limit);
    const search = filter.search?.trim();
    const where: Prisma.PegawaiWhereInput = {
      deletedAt: null,
      status: StatusPegawai.AKTIF,
      ...(filter.satkerId ? { unitKerjaId: filter.satkerId } : {}),
      ...(search
        ? {
            OR: [
              { namaLengkap: { contains: search, mode: "insensitive" } },
              { nip: { contains: search, mode: "insensitive" } },
              { jabatan: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [pegawaiRows, petaJabatan] = await Promise.all([
      this.prisma.pegawai.findMany({
        where,
        include: {
          unitKerja: { select: { name: true } },
          jenjangJabatan: { select: { nama: true } },
          golonganRef: { select: { kode: true } },
          profilPengembangan: { select: { id: true } },
          userAkun: { select: { id: true, isActive: true, deletedAt: true } },
          _count: {
            select: {
              penetapanPak: true,
              akBulanan: { where: { tahun } },
            },
          },
        },
        orderBy: { namaLengkap: "asc" },
      }),
      this.loadPetaJabatan(tahun),
    ]);

    const abkMap = abkStatusByEmployee(petaJabatan);
    const allRows = pegawaiRows.map((pegawai) =>
      buildRow(pegawai, abkMap.get(pegawai.id) ?? "PERLU_DATA", tahun)
    );
    const filteredRows = allRows.filter((row) => {
      if (!filter.modul || !filter.status) return true;
      return selectedStatus(row, filter.modul) === filter.status;
    });
    const start = (page - 1) * limit;
    const rows = filteredRows.slice(start, start + limit);

    return ok({
      tahun,
      summary: {
        total: allRows.length,
        masterSiap: allRows.filter((row) => row.masterStatus === "SIAP").length,
        abkSiap: allRows.filter((row) => row.abkStatus === "SIAP").length,
        pakSiap: allRows.filter((row) => row.pakStatus === "SIAP").length,
        mutasiTbSiap: allRows.filter((row) => row.mutasiTbStatus === "SIAP").length,
        akunSiap: allRows.filter((row) => row.akunStatus === "SIAP").length,
      },
      rows,
      pagination: {
        page,
        limit,
        total: filteredRows.length,
      },
    });
  }
}

// Nama baru yang digunakan oleh UI dan composition root. Alias lama dipertahankan
// sementara agar integrasi internal yang belum bermigrasi tidak menjadi breaking change.
export { KesehatanDataPegawai as StatusDataKepegawaian };
export type ModulStatusData = ModulKesehatanData;
export type KondisiStatusData = StatusKesehatanData;
export type StatusDataKepegawaianFilter = KesehatanDataPegawaiFilter;
export type StatusDataKepegawaianRow = KesehatanDataPegawaiRow;
export type StatusDataKepegawaianResult = KesehatanDataPegawaiResult;
