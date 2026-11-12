import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { GetRencanaPeriodePageData } from "../src/core/use-cases/perencanaan/GetRencanaPeriodePageData";
import type { IPerencanaanPageQuery } from "../src/core/repositories/IPerencanaanPageQuery";
import type { IOpsiPegawaiQuery } from "../src/core/repositories/IOpsiPegawaiQuery";
import type { IRencanaPenugasanRepository } from "../src/core/repositories/IRencanaPenugasanRepository";
import { RencanaPenugasan } from "../src/core/entities/RencanaPenugasan";
import { JenisRencana } from "../src/generated/prisma/enums";
import { unwrap } from "../src/interface-adapters/http/unwrap";

function rencana(overrides: Partial<Parameters<typeof RencanaPenugasan.reconstitute>[0]> & { id: string }) {
  return RencanaPenugasan.reconstitute({
    tahun: 2027,
    jenis: JenisRencana.PROMOSI,
    pegawaiId: null,
    formasiJabatanId: null,
    periodeId: null,
    tanggalEfektif: null,
    jumlah: 1,
    catatan: null,
    createdById: null,
    realisasiPada: null,
    realisasiPenugasanId: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deletedAt: null,
    ...overrides,
  });
}

/** Menangkap filter yang benar-benar diteruskan ke port pegawai. */
type PegawaiFilterCapture = {
  satkerIds?: string[];
  jabatan?: string;
  ids?: string[];
  search?: string;
  skip: number;
  take: number;
};
let capturedPegawaiFilter: PegawaiFilterCapture | null = null;
function captured(): PegawaiFilterCapture | null {
  return capturedPegawaiFilter;
}

function buildQuery(rows: RencanaPenugasan[]) {
  const formasiIds = [
    ...new Set(rows.map((r) => r.formasiJabatanId).filter((v): v is string => !!v)),
  ];
  return {
    findFormasiHeader: async () => null,
    findKebutuhanPaged: async () => ({ rows: [], total: 0 }),
    findPenugasanPaged: async () => ({ rows: [], total: 0 }),
    findPenugasanAktual: async () => [],
    listJabatanKatalogAktif: async () => [],
    findKebutuhanExisting: async () => null,
    listJenjangPerencanaan: async () => [],
    findPegawaiTanpaPenugasanAktif: async () => [],
    findSatkerOptionsByIds: async (ids: string[]) =>
      ids.map((id) => ({ id, nama: `Unit ${id}` })),
    findFormasiLabels: async (ids: string[]) =>
      ids.map((id) => ({ id, jabatanNama: "Statistisi", satkerNama: "BPS" })),
    findPegawaiRencanaPage: async (filter: PegawaiFilterCapture) => {
      capturedPegawaiFilter = filter;
      return { rows: [], total: 0 };
    },
    listDistinctJabatan: async () => [],
    listPegawaiAktifNip: async () => [],
    listFormasiAktifOptions: async () => [],
    __formasiIds: formasiIds,
  } as unknown as IPerencanaanPageQuery & { __formasiIds: string[] };
}

const opsiQuery = {
  findSatker: async () => [{ id: "u1", nama: "Unit u1" }],
  findJenjang: async () => [],
  findGolongan: async () => [],
  findPegawaiAktif: async () => [],
} as unknown as IOpsiPegawaiQuery;

function buildRencanaRepo(rows: RencanaPenugasan[]) {
  return {
    findAll: async (filter: { satkerIds?: string[] }) => {
      // Array kosong harus eksplisit kosong — bukan tanpa batas.
      if (filter.satkerIds && filter.satkerIds.length === 0) {
        return { data: [], total: 0 };
      }
      return { data: rows, total: rows.length };
    },
    findById: async () => null,
    findPegawaiSummary: async () => null,
    findFormasiSummary: async () => null,
    create: async () => rows[0],
    update: async () => rows[0],
    delete: async () => undefined,
    realisasi: async () => ({ penugasanBaruId: null }),
  } as unknown as IRencanaPenugasanRepository;
}

describe("GetRencanaPeriodePageData", () => {
  it("scope KEPALA ∩ filter satker di luar scope → kosong eksplisit", async () => {
    capturedPegawaiFilter = null;
    const rows = [rencana({ id: "r1", pegawaiId: "p1" })];
    const data = unwrap(
      await new GetRencanaPeriodePageData(
        buildQuery(rows),
        opsiQuery,
        buildRencanaRepo(rows)
      ).execute({
        periodeId: "per1",
        scopeSatkerIds: ["u1"],
        satkerIdFilter: "u-lain",
        page: 1,
        pageSize: 20,
        includeFormOptions: false,
      })
    );
    assert.equal(data.rencanaRows.length, 0);
    assert.deepEqual(captured()?.satkerIds, []);
  });

  it("scope KEPALA tanpa filter → satkerIds = scope; opsi satker scoped", async () => {
    capturedPegawaiFilter = null;
    const rows = [rencana({ id: "r1", pegawaiId: "p1" })];
    const data = unwrap(
      await new GetRencanaPeriodePageData(
        buildQuery(rows),
        opsiQuery,
        buildRencanaRepo(rows)
      ).execute({
        periodeId: "per1",
        scopeSatkerIds: ["u1"],
        page: 1,
        pageSize: 20,
        includeFormOptions: false,
      })
    );
    assert.deepEqual(captured()?.satkerIds, ["u1"]);
    assert.deepEqual(data.satkerOptions, [{ id: "u1", nama: "Unit u1" }]);
  });

  it("admin (scope null) + filter jenis → ids pegawai berjenis itu diteruskan", async () => {
    capturedPegawaiFilter = null;
    const rows = [
      rencana({ id: "r1", pegawaiId: "p1", jenis: JenisRencana.PROMOSI }),
      rencana({ id: "r2", pegawaiId: "p2", jenis: JenisRencana.KELUAR }),
    ];
    const data = unwrap(
      await new GetRencanaPeriodePageData(
        buildQuery(rows),
        opsiQuery,
        buildRencanaRepo(rows)
      ).execute({
        periodeId: "per1",
        scopeSatkerIds: null,
        jenisRencana: JenisRencana.PROMOSI,
        page: 1,
        pageSize: 20,
        includeFormOptions: false,
      })
    );
    assert.deepEqual(captured()?.ids, ["p1"]);
    // Opsi satker admin = semua satker berkode (dari port opsi).
    assert.deepEqual(data.satkerOptions, [{ id: "u1", nama: "Unit u1" }]);
  });

  it("canWrite → formOptions terisi; tidak → null", async () => {
    const rows = [rencana({ id: "r1" })];
    const query = {
      ...buildQuery(rows),
      listPegawaiAktifNip: async () => [
        { id: "p1", namaLengkap: "Budi", nip: "1" },
      ],
      listFormasiAktifOptions: async () => [
        { id: "f1", jabatanNama: "Statistisi", satkerNama: "BPS" },
      ],
    } as unknown as IPerencanaanPageQuery;
    const withOptions = unwrap(
      await new GetRencanaPeriodePageData(query, opsiQuery, buildRencanaRepo(rows)).execute({
        periodeId: "per1",
        scopeSatkerIds: null,
        page: 1,
        pageSize: 20,
        includeFormOptions: true,
      })
    );
    assert.deepEqual(withOptions.formOptions?.pegawai, [
      { id: "p1", nama: "Budi", nip: "1" },
    ]);
    const withoutOptions = unwrap(
      await new GetRencanaPeriodePageData(query, opsiQuery, buildRencanaRepo(rows)).execute({
        periodeId: "per1",
        scopeSatkerIds: null,
        page: 1,
        pageSize: 20,
        includeFormOptions: false,
      })
    );
    assert.equal(withoutOptions.formOptions, null);
  });
});
