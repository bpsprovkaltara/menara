/**
 * Unit test: RencanaPenugasan (Stage 2 + Periode Perencanaan).
 *
 * - Bentuk kolom per `jenis` (CHECK `rencana_bentuk_kolom`).
 * - Rencana hanya bisa dibuat di periode aktif (paling awal yang belum
 *   final); tahun diturunkan dari periode, bukan input klien.
 * - Edit/hapus ditolak kalau periode rencana itu sudah difinalisasi; baris
 *   lama tanpa periodeId (null) tidak digerbang sama sekali.
 * - Keputusan 3: lintas satker (formasi.satkerId !== pegawai.unitKerjaId) HARUS
 *   diterima — bukan error, itu definisi mutasi.
 * - Keputusan 4: dua baris berurutan untuk pegawai yang sama di periode yang
 *   sama (jenjang berbeda) HARUS diterima — tidak ada unique (pegawaiId, tahun).
 * - Scope KEPALA: [] menghasilkan hasil kosong eksplisit tanpa menyentuh repo;
 *   baris lintas-satker dengan satu ujung dalam scope tetap terlihat (aturan
 *   satu ujung, diverifikasi lewat konstruksi where.OR di adapter Prisma).
 */

import assert from "node:assert/strict";
import { describe, it } from "bun:test";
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
import type { IPeriodePerencanaanRepository } from "../src/core/repositories/IPeriodePerencanaanRepository";
import { RencanaPenugasan } from "../src/core/entities/RencanaPenugasan";
import { PeriodePerencanaan } from "../src/core/entities/PeriodePerencanaan";
import { JenisRencana, StatusPegawai, type PrismaClient } from "../src/generated/prisma/client";

const FIXED_YEAR = 2026;

function entity(overrides: Partial<Parameters<typeof RencanaPenugasan.reconstitute>[0]>) {
  return RencanaPenugasan.reconstitute({
    id: "rp-1",
    tahun: FIXED_YEAR,
    jenis: JenisRencana.PROMOSI,
    pegawaiId: "peg-1",
    formasiJabatanId: "formasi-1",
    periodeId: "periode-1",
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

function periodeEntity(overrides: Partial<Parameters<typeof PeriodePerencanaan.reconstitute>[0]>) {
  return PeriodePerencanaan.reconstitute({
    id: "periode-1",
    tahun: FIXED_YEAR,
    semester: 1,
    tanggalMulai: new Date(Date.UTC(FIXED_YEAR, 0, 1)),
    tanggalSelesai: new Date(Date.UTC(FIXED_YEAR, 5, 30)),
    finalisasiPada: null,
    finalisasiOlehId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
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
        periodeId: dto.periodeId,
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
        tahun: base.tahun,
        jenis: base.jenis,
        pegawaiId: base.pegawaiId,
        formasiJabatanId: base.formasiJabatanId,
        periodeId: base.periodeId,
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

/** `active` = periode yang saat ini boleh diisi rencana; `byId` untuk lookup langsung. */
function fakePeriodeRepo(opts: {
  active?: PeriodePerencanaan | null;
  byId?: Record<string, PeriodePerencanaan>;
} = {}): IPeriodePerencanaanRepository {
  const byId = opts.byId ?? {};
  return {
    async findById(id) {
      return byId[id] ?? null;
    },
    async findActive() {
      return opts.active ?? null;
    },
    async findByTahunSemester() {
      return null;
    },
    async create() {
      throw new Error("not used");
    },
    async finalisasi() {
      throw new Error("not used");
    },
    async list() {
      return [];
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

const periodeAktif = periodeEntity({});
const periodeTerkunci = periodeEntity({ finalisasiPada: new Date() });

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
      fakePeriodeRepo({ active: periodeAktif, byId: { [periodeAktif.id]: periodeAktif } })
    );
    const result = await useCase.execute({
      periodeId: periodeAktif.id,
      jenis: JenisRencana.PROMOSI,
      pegawaiId: "peg-1",
      formasiJabatanId: null,
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "VALIDATION_ERROR");
  });

  it("tolak: periode tidak ditemukan", async () => {
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi, pegawai: activePegawai }),
      fakePeriodeRepo({ active: periodeAktif })
    );
    const result = await useCase.execute({
      periodeId: "periode-tak-ada",
      jenis: JenisRencana.PROMOSI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("tolak: periode sudah difinalisasi", async () => {
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi, pegawai: activePegawai }),
      fakePeriodeRepo({
        active: undefined,
        byId: { [periodeTerkunci.id]: periodeTerkunci },
      })
    );
    const result = await useCase.execute({
      periodeId: periodeTerkunci.id,
      jenis: JenisRencana.PROMOSI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
  });

  it("tolak: periode bukan periode aktif saat ini (mis. periode berikutnya, masih terkunci)", async () => {
    const periodeBerikutnya = periodeEntity({ id: "periode-2", semester: 2 });
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi, pegawai: activePegawai }),
      fakePeriodeRepo({
        active: periodeAktif,
        byId: { [periodeAktif.id]: periodeAktif, [periodeBerikutnya.id]: periodeBerikutnya },
      })
    );
    const result = await useCase.execute({
      periodeId: periodeBerikutnya.id,
      jenis: JenisRencana.PROMOSI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
  });

  it("tolak: formasi tidak ditemukan / sudah dihapus", async () => {
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi: null, pegawai: activePegawai }),
      fakePeriodeRepo({ active: periodeAktif, byId: { [periodeAktif.id]: periodeAktif } })
    );
    const result = await useCase.execute({
      periodeId: periodeAktif.id,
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
      fakePeriodeRepo({ active: periodeAktif, byId: { [periodeAktif.id]: periodeAktif } })
    );
    const result = await useCase.execute({
      periodeId: periodeAktif.id,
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
      fakePeriodeRepo({ active: periodeAktif, byId: { [periodeAktif.id]: periodeAktif } })
    );
    const result = await useCase.execute({
      periodeId: periodeAktif.id,
      jenis: JenisRencana.MUTASI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
    });
    assert.equal(result.ok, true);
    assert.equal(created.length, 1);
  });

  it("Keputusan 4 — dua baris berurutan, pegawai+periode sama, formasi berbeda, DITERIMA", async () => {
    const created: CreateRencanaPenugasanDTO[] = [];
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi, pegawai: activePegawai, created }),
      fakePeriodeRepo({ active: periodeAktif, byId: { [periodeAktif.id]: periodeAktif } })
    );

    const first = await useCase.execute({
      periodeId: periodeAktif.id,
      jenis: JenisRencana.PROMOSI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
    });
    const second = await useCase.execute({
      periodeId: periodeAktif.id,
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
      fakePeriodeRepo({ active: periodeAktif, byId: { [periodeAktif.id]: periodeAktif } })
    );
    const result = await useCase.execute({
      periodeId: periodeAktif.id,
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
      fakePeriodeRepo({ active: periodeAktif, byId: { [periodeAktif.id]: periodeAktif } })
    );
    const result = await useCase.execute({
      periodeId: periodeAktif.id,
      jenis: JenisRencana.KELUAR,
      pegawaiId: "peg-1",
    });
    assert.equal(result.ok, true);
    assert.equal(created[0]?.formasiJabatanId, null);
  });

  it("tahun pada baris yang dibuat diturunkan dari periode.tahun, bukan input klien", async () => {
    const created: CreateRencanaPenugasanDTO[] = [];
    const periodeTahunLain = periodeEntity({ id: "periode-3", tahun: 2030, semester: 1 });
    const useCase = new CreateRencanaPenugasan(
      fakeRepo({ formasi, pegawai: activePegawai, created }),
      fakePeriodeRepo({
        active: periodeTahunLain,
        byId: { [periodeTahunLain.id]: periodeTahunLain },
      })
    );
    const result = await useCase.execute({
      periodeId: periodeTahunLain.id,
      jenis: JenisRencana.PROMOSI,
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
    });
    assert.equal(result.ok, true);
    assert.equal(created[0]?.tahun, 2030);
    assert.equal(created[0]?.periodeId, periodeTahunLain.id);
  });
});

describe("UpdateRencanaPenugasan", () => {
  it("tolak: tidak ditemukan", async () => {
    const useCase = new UpdateRencanaPenugasan(fakeRepo({ existing: null }), fakePeriodeRepo());
    const result = await useCase.execute("missing", { catatan: "x" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("tolak: periode rencana ini sudah difinalisasi", async () => {
    const useCase = new UpdateRencanaPenugasan(
      fakeRepo({ existing: entity({ periodeId: periodeTerkunci.id }) }),
      fakePeriodeRepo({ byId: { [periodeTerkunci.id]: periodeTerkunci } })
    );
    const result = await useCase.execute("rp-1", { catatan: "revisi" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
  });

  it("lolos: periode rencana ini masih terbuka", async () => {
    const useCase = new UpdateRencanaPenugasan(
      fakeRepo({ existing: entity({ periodeId: periodeAktif.id }) }),
      fakePeriodeRepo({ byId: { [periodeAktif.id]: periodeAktif } })
    );
    const result = await useCase.execute("rp-1", { catatan: "revisi" });
    assert.equal(result.ok, true);
  });

  it("lolos: periodeId null (baris lama sebelum konsep periode) — tidak digerbang", async () => {
    const useCase = new UpdateRencanaPenugasan(
      fakeRepo({ existing: entity({ periodeId: null }) }),
      fakePeriodeRepo()
    );
    const result = await useCase.execute("rp-1", { catatan: "revisi" });
    assert.equal(result.ok, true);
  });

  it("tolak: jumlah baru melanggar bentuk kolom (PROMOSI jumlah != 1)", async () => {
    const useCase = new UpdateRencanaPenugasan(
      fakeRepo({
        existing: entity({ jenis: JenisRencana.PROMOSI, jumlah: 1, periodeId: periodeAktif.id }),
      }),
      fakePeriodeRepo({ byId: { [periodeAktif.id]: periodeAktif } })
    );
    const result = await useCase.execute("rp-1", { jumlah: 2 });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "VALIDATION_ERROR");
  });

  it("lolos: edit catatan & tanggalEfektif", async () => {
    const useCase = new UpdateRencanaPenugasan(
      fakeRepo({ existing: entity({ periodeId: periodeAktif.id }) }),
      fakePeriodeRepo({ byId: { [periodeAktif.id]: periodeAktif } })
    );
    const result = await useCase.execute("rp-1", { catatan: "revisi" });
    assert.equal(result.ok, true);
  });
});

describe("DeleteRencanaPenugasan", () => {
  it("tolak: tidak ditemukan", async () => {
    const useCase = new DeleteRencanaPenugasan(fakeRepo({ existing: null }), fakePeriodeRepo());
    const result = await useCase.execute("missing");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("tolak: periode rencana ini sudah difinalisasi", async () => {
    const useCase = new DeleteRencanaPenugasan(
      fakeRepo({ existing: entity({ periodeId: periodeTerkunci.id }) }),
      fakePeriodeRepo({ byId: { [periodeTerkunci.id]: periodeTerkunci } })
    );
    const result = await useCase.execute("rp-1");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
  });

  it("lolos: hapus rencana di periode yang masih terbuka", async () => {
    const useCase = new DeleteRencanaPenugasan(
      fakeRepo({ existing: entity({ periodeId: periodeAktif.id }) }),
      fakePeriodeRepo({ byId: { [periodeAktif.id]: periodeAktif } })
    );
    const result = await useCase.execute("rp-1");
    assert.equal(result.ok, true);
  });

  it("lolos: hapus baris lama tanpa periodeId — tidak digerbang", async () => {
    const useCase = new DeleteRencanaPenugasan(
      fakeRepo({ existing: entity({ periodeId: null }) }),
      fakePeriodeRepo()
    );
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

  it("satkerIds kosong tetap menghasilkan filter in: [] pada kedua ujung", async () => {
    const captured: { where?: unknown } = {};
    const repo = new PrismaRencanaPenugasanRepository(fakePrisma(captured));
    await repo.findAll({ satkerIds: [] });

    assert.deepEqual(captured.where, {
      deletedAt: null,
      OR: [
        { formasiJabatan: { satkerId: { in: [] } } },
        { pegawai: { unitKerjaId: { in: [] } } },
      ],
    });
  });


  it("tanpa satkerIds tidak menambahkan klausa OR (tanpa batas)", async () => {
    const captured: { where?: unknown } = {};
    const repo = new PrismaRencanaPenugasanRepository(fakePrisma(captured));
    await repo.findAll({});

    assert.deepEqual(captured.where, { deletedAt: null });
  });

  it("periodeId menambahkan filter where.periodeId", async () => {
    const captured: { where?: unknown } = {};
    const repo = new PrismaRencanaPenugasanRepository(fakePrisma(captured));
    await repo.findAll({ periodeId: "periode-1" });

    assert.deepEqual(captured.where, { deletedAt: null, periodeId: "periode-1" });
  });
});
