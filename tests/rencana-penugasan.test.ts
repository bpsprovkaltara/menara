/**
 * Unit test: RencanaPenugasan (Stage 2).
 *
 * - Bentuk kolom per `jenis` (CHECK `rencana_bentuk_kolom`).
 * - Penolakan tahun lampau (Create & Update).
 * - Keputusan 3: lintas satker (formasi.satkerId !== pegawai.unitKerjaId) HARUS
 *   diterima — bukan error, itu definisi mutasi.
 * - Keputusan 4: dua baris berurutan untuk pegawai yang sama di tahun yang
 *   sama (jenjang berbeda) HARUS diterima — tidak ada unique (pegawaiId, tahun).
 * - Scope KEPALA: [] menghasilkan hasil kosong eksplisit tanpa menyentuh repo;
 *   baris lintas-satker dengan satu ujung dalam scope tetap terlihat (aturan
 *   satu ujung, diverifikasi lewat konstruksi where.OR di adapter Prisma).
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { CreateRencanaPenugasan } from "../src/core/use-cases/rencana-penugasan/CreateRencanaPenugasan";
import { UpdateRencanaPenugasan } from "../src/core/use-cases/rencana-penugasan/UpdateRencanaPenugasan";
import { DeleteRencanaPenugasan } from "../src/core/use-cases/rencana-penugasan/DeleteRencanaPenugasan";
import { ListRencanaPenugasan } from "../src/core/use-cases/rencana-penugasan/ListRencanaPenugasan";
import { validateBentukKolom } from "../src/core/use-cases/rencana-penugasan/validate-bentuk-kolom";
import { PrismaRencanaPenugasanRepository } from "../src/infrastructure/database/repositories/PrismaRencanaPenugasanRepository";
import type {
  IRencanaPenugasanRepository,
  RencanaFormasiSummary,
  RencanaPegawaiSummary,
  CreateRencanaPenugasanDTO,
  RencanaPenugasanFilter,
} from "../src/core/repositories/IRencanaPenugasanRepository";
import { RencanaPenugasan } from "../src/core/entities/RencanaPenugasan";
import { JenisRencana, StatusPegawai, type PrismaClient } from "../src/generated/prisma/client";

const FIXED_YEAR = 2026;
const currentYear = () => FIXED_YEAR;

function entity(overrides: Partial<Parameters<typeof RencanaPenugasan.reconstitute>[0]>) {
  return RencanaPenugasan.reconstitute({
    id: "rp-1",
    tahun: FIXED_YEAR,
    jenis: JenisRencana.PROMOSI,
    pegawaiId: "peg-1",
    formasiJabatanId: "formasi-1",
    tanggalEfektif: null,
    jumlah: 1,
    catatan: null,
    createdById: null,
    realisasiPada: null,
    realisasiPenugasanId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  });
}

function fakeRepo(opts: {
  formasi?: RencanaFormasiSummary | null;
  pegawai?: RencanaPegawaiSummary | null;
  existing?: RencanaPenugasan | null;
  created?: CreateRencanaPenugasanDTO[];
  findAllSpy?: { called: boolean };
} = {}): IRencanaPenugasanRepository {
  const created = opts.created ?? [];
  return {
    async findById() {
      return opts.existing ?? null;
    },
    async findAll(filter: RencanaPenugasanFilter) {
      if (opts.findAllSpy) opts.findAllSpy.called = true;
      void filter;
      return { data: [], total: 0 };
    },
    async findPegawaiSummary() {
      return opts.pegawai ?? null;
    },
    async findFormasiSummary() {
      return opts.formasi ?? null;
    },
    async create(dto: CreateRencanaPenugasanDTO) {
      created.push(dto);
      return entity({
        id: dto.id,
        tahun: dto.tahun,
        jenis: dto.jenis,
        pegawaiId: dto.pegawaiId,
        formasiJabatanId: dto.formasiJabatanId,
        tanggalEfektif: dto.tanggalEfektif,
        jumlah: dto.jumlah,
        catatan: dto.catatan,
        createdById: dto.createdById,
      });
    },
    async update(id, dto) {
      const base = opts.existing ?? entity({});
      return entity({
        id,
        tahun: dto.tahun ?? base.tahun,
        jenis: base.jenis,
        pegawaiId: base.pegawaiId,
        formasiJabatanId: base.formasiJabatanId,
        tanggalEfektif:
          dto.tanggalEfektif !== undefined ? dto.tanggalEfektif : base.tanggalEfektif,
        jumlah: dto.jumlah ?? base.jumlah,
        catatan: dto.catatan !== undefined ? dto.catatan : base.catatan,
      });
    },
    async delete() {},
    async realisasi() {
      throw new Error("not used");
    },
  };
}

const activePegawai: RencanaPegawaiSummary = {
  id: "peg-1",
  unitKerjaId: "unit-lama",
  status: StatusPegawai.AKTIF,
  deletedAt: null,
};
const formasi: RencanaFormasiSummary = {
  id: "formasi-1",
  satkerId: "unit-baru",
  deletedAt: null,
};

describe("validateBentukKolom", () => {
  it("PROMOSI/MUTASI wajib pegawai + formasi, jumlah=1", () => {
    assert.equal(
      validateBentukKolom({ jenis: JenisRencana.PROMOSI, pegawaiId: "p", formasiJabatanId: "f", jumlah: 1 }),
      null
    );
    assert.ok(
      validateBentukKolom({ jenis: JenisRencana.PROMOSI, pegawaiId: null, formasiJabatanId: "f", jumlah: 1 })
    );
    assert.ok(
      validateBentukKolom({ jenis: JenisRencana.MUTASI, pegawaiId: "p", formasiJabatanId: null, jumlah: 1 })
    );
    assert.ok(
      validateBentukKolom({ jenis: JenisRencana.MUTASI, pegawaiId: "p", formasiJabatanId: "f", jumlah: 2 })
    );
  });

  it("PEGAWAI_BARU: pegawai harus null, formasi wajib, jumlah >= 1", () => {
    assert.equal(
      validateBentukKolom({ jenis: JenisRencana.PEGAWAI_BARU, pegawaiId: null, formasiJabatanId: "f", jumlah: 3 }),
      null
    );
    assert.ok(
      validateBentukKolom({ jenis: JenisRencana.PEGAWAI_BARU, pegawaiId: "p", formasiJabatanId: "f", jumlah: 1 })
    );
    assert.ok(
      validateBentukKolom({ jenis: JenisRencana.PEGAWAI_BARU, pegawaiId: null, formasiJabatanId: null, jumlah: 1 })
    );
    assert.ok(
      validateBentukKolom({ jenis: JenisRencana.PEGAWAI_BARU, pegawaiId: null, formasiJabatanId: "f", jumlah: 0 })
    );
  });

  it("KELUAR: pegawai wajib, formasi harus null, jumlah=1", () => {
    assert.equal(
      validateBentukKolom({ jenis: JenisRencana.KELUAR, pegawaiId: "p", formasiJabatanId: null, jumlah: 1 }),
      null
    );
    assert.ok(
      validateBentukKolom({ jenis: JenisRencana.KELUAR, pegawaiId: null, formasiJabatanId: null, jumlah: 1 })
    );
    assert.ok(
      validateBentukKolom({ jenis: JenisRencana.KELUAR, pegawaiId: "p", formasiJabatanId: "f", jumlah: 1 })
    );
    assert.ok(
      validateBentukKolom({ jenis: JenisRencana.KELUAR, pegawaiId: "p", formasiJabatanId: null, jumlah: 2 })
    );
  });
});

describe("CreateRencanaPenugasan", () => {
  it("tolak: bentuk kolom salah (PROMOSI tanpa formasi)", async () => {
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi, pegawai: activePegawai }),
      currentYear
    );
    const result = await useCase.execute({
      tahun: FIXED_YEAR,
      jenis: JenisRencana.PROMOSI,
      pegawaiId: "peg-1",
      formasiJabatanId: null,
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "VALIDATION_ERROR");
  });

  it("tolak: tahun lampau", async () => {
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi, pegawai: activePegawai }),
      currentYear
    );
    const result = await useCase.execute({
      tahun: FIXED_YEAR - 1,
      jenis: JenisRencana.PROMOSI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "VALIDATION_ERROR");
  });

  it("tolak: formasi tidak ditemukan / sudah dihapus", async () => {
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi: null, pegawai: activePegawai }),
      currentYear
    );
    const result = await useCase.execute({
      tahun: FIXED_YEAR,
      jenis: JenisRencana.PROMOSI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("tolak: pegawai tidak aktif", async () => {
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi, pegawai: { ...activePegawai, status: StatusPegawai.NON_AKTIF } }),
      currentYear
    );
    const result = await useCase.execute({
      tahun: FIXED_YEAR,
      jenis: JenisRencana.PROMOSI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "VALIDATION_ERROR");
  });

  it("Keputusan 3 — lintas satker (formasi.satkerId !== pegawai.unitKerjaId) DITERIMA", async () => {
    // activePegawai.unitKerjaId = "unit-lama", formasi.satkerId = "unit-baru" — beda satker.
    const created: CreateRencanaPenugasanDTO[] = [];
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi, pegawai: activePegawai, created }),
      currentYear
    );
    const result = await useCase.execute({
      tahun: FIXED_YEAR,
      jenis: JenisRencana.MUTASI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
    });
    assert.equal(result.ok, true);
    assert.equal(created.length, 1);
  });

  it("Keputusan 4 — dua baris berurutan, pegawai+tahun sama, formasi berbeda, DITERIMA", async () => {
    const created: CreateRencanaPenugasanDTO[] = [];
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi, pegawai: activePegawai, created }),
      currentYear
    );

    const first = await useCase.execute({
      tahun: FIXED_YEAR,
      jenis: JenisRencana.PROMOSI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
    });
    const second = await useCase.execute({
      tahun: FIXED_YEAR,
      jenis: JenisRencana.MUTASI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-2",
    });

    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    assert.equal(created.length, 2);
  });

  it("lolos: PEGAWAI_BARU tanpa pegawai, jumlah >= 1", async () => {
    const created: CreateRencanaPenugasanDTO[] = [];
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi, created }),
      currentYear
    );
    const result = await useCase.execute({
      tahun: FIXED_YEAR,
      jenis: JenisRencana.PEGAWAI_BARU,
      formasiJabatanId: "formasi-1",
      jumlah: 3,
    });
    assert.equal(result.ok, true);
    assert.equal(created[0]?.pegawaiId, null);
    assert.equal(created[0]?.jumlah, 3);
  });

  it("lolos: KELUAR tanpa formasi", async () => {
    const created: CreateRencanaPenugasanDTO[] = [];
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ pegawai: activePegawai, created }),
      currentYear
    );
    const result = await useCase.execute({
      tahun: FIXED_YEAR,
      jenis: JenisRencana.KELUAR,
      pegawaiId: "peg-1",
    });
    assert.equal(result.ok, true);
    assert.equal(created[0]?.formasiJabatanId, null);
  });
});

describe("UpdateRencanaPenugasan", () => {
  it("tolak: tidak ditemukan", async () => {
    const useCase = new UpdateRencanaPenugasan(fakeRepo({ existing: null }), currentYear);
    const result = await useCase.execute("missing", { catatan: "x" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("tolak: tahun baru < tahun berjalan", async () => {
    const useCase = new UpdateRencanaPenugasan(fakeRepo({ existing: entity({}) }), currentYear);
    const result = await useCase.execute("rp-1", { tahun: FIXED_YEAR - 1 });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "VALIDATION_ERROR");
  });

  it("tolak: jumlah baru melanggar bentuk kolom (PROMOSI jumlah != 1)", async () => {
    const useCase = new UpdateRencanaPenugasan(
      fakeRepo({ existing: entity({ jenis: JenisRencana.PROMOSI, jumlah: 1 }) }),
      currentYear
    );
    const result = await useCase.execute("rp-1", { jumlah: 2 });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "VALIDATION_ERROR");
  });

  it("lolos: edit catatan & tanggalEfektif", async () => {
    const useCase = new UpdateRencanaPenugasan(fakeRepo({ existing: entity({}) }), currentYear);
    const result = await useCase.execute("rp-1", { catatan: "revisi" });
    assert.equal(result.ok, true);
  });
});

describe("DeleteRencanaPenugasan", () => {
  it("tolak: tidak ditemukan", async () => {
    const useCase = new DeleteRencanaPenugasan(fakeRepo({ existing: null }));
    const result = await useCase.execute("missing");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("lolos: hapus rencana yang ada", async () => {
    const useCase = new DeleteRencanaPenugasan(fakeRepo({ existing: entity({}) }));
    const result = await useCase.execute("rp-1");
    assert.equal(result.ok, true);
  });
});

describe("ListRencanaPenugasan — scope KEPALA", () => {
  it("satkerIds: [] menghasilkan hasil kosong TANPA menyentuh repository", async () => {
    const spy = { called: false };
    const useCase = new ListRencanaPenugasan(fakeRepo({ findAllSpy: spy }));
    const result = await useCase.execute({ satkerIds: [] });
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.value, { data: [], total: 0 });
    assert.equal(spy.called, false, "repo.findAll tidak boleh dipanggil untuk scope kosong");
  });

  it("satkerIds undefined (SUPER_ADMIN/ADMIN) meneruskan ke repository tanpa batas", async () => {
    const spy = { called: false };
    const useCase = new ListRencanaPenugasan(fakeRepo({ findAllSpy: spy }));
    const result = await useCase.execute({});
    assert.equal(result.ok, true);
    assert.equal(spy.called, true);
  });
});

describe("PrismaRencanaPenugasanRepository.findAll — aturan satu ujung", () => {
  function fakePrisma(captured: { where?: unknown }): PrismaClient {
    return {
      $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          rencanaPenugasan: {
            findMany: async (args: { where: unknown }) => {
              captured.where = args.where;
              return [];
            },
            count: async () => 0,
          },
        }),
    } as unknown as PrismaClient;
  }

  it("scope non-kosong menghasilkan where.OR pada formasi.satkerId dan pegawai.unitKerjaId (satu ujung cukup)", async () => {
    const captured: { where?: unknown } = {};
    const repo = new PrismaRencanaPenugasanRepository(fakePrisma(captured));
    await repo.findAll({ satkerIds: ["unit-a", "unit-b"] });

    assert.deepEqual(captured.where, {
      deletedAt: null,
      OR: [
        { formasiJabatan: { satkerId: { in: ["unit-a", "unit-b"] } } },
        { pegawai: { unitKerjaId: { in: ["unit-a", "unit-b"] } } },
      ],
    });
  });

  it("tanpa satkerIds tidak menambahkan klausa OR (tanpa batas)", async () => {
    const captured: { where?: unknown } = {};
    const repo = new PrismaRencanaPenugasanRepository(fakePrisma(captured));
    await repo.findAll({});

    assert.deepEqual(captured.where, { deletedAt: null });
  });
});
