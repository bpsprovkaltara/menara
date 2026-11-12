/**
 * Unit test: RealisasiRencanaPenugasan (Stage 5 — realisasi rencana).
 *
 * - RealisasiRencanaPenugasan (use case): penolakan (tidak ditemukan, sudah
 *   direalisasikan, slot pegawaiId null, pegawai tidak aktif/tidak
 *   ditemukan, formasi tidak ditemukan) dan fallback tanggalEfektif.
 * - PrismaRencanaPenugasanRepository.realisasi: perilaku per bentuk rencana
 *   (promosi satker sama, mutasi lintas satker, keluar) lewat fake
 *   PrismaClient yang meniru semantik commit/rollback `$transaction` —
 *   staging hanya digabung ke "database" kalau callback resolve; kalau
 *   callback melempar, staging dibuang dan store luar tidak berubah. Ini
 *   memverifikasi kode repository benar-benar menaruh semua tulisan di
 *   dalam satu callback transaksi (bukan di luar/menyebar) — jaminan
 *   rollback yang sesungguhnya adalah tanggung jawab Prisma+Postgres, bukan
 *   sesuatu yang bisa dibuktikan ulang oleh unit test tanpa DB nyata.
 * - Route POST /api/v1/rencana-penugasan/[id]/realisasi: status & envelope.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { RealisasiRencanaPenugasan } from "../src/core/use-cases/rencana-penugasan/RealisasiRencanaPenugasan";
import { PrismaRencanaPenugasanRepository } from "../src/infrastructure/database/repositories/PrismaRencanaPenugasanRepository";
import type {
  IRencanaPenugasanRepository,
  RealisasiRencanaPenugasanInput,
  RencanaFormasiSummary,
  RencanaPegawaiSummary,
} from "../src/core/repositories/IRencanaPenugasanRepository";
import { RencanaPenugasan } from "../src/core/entities/RencanaPenugasan";
import { JenisRencana, StatusPegawai, type PrismaClient } from "../src/generated/prisma/client";

const FIXED_YEAR = 2026;
const clock = () => new Date("2026-06-15T00:00:00.000Z");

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

function fakeRepo(opts: {
  existing?: RencanaPenugasan | null;
  pegawai?: RencanaPegawaiSummary | null;
  formasi?: RencanaFormasiSummary | null;
  realisasiSpy?: { calledWith?: RealisasiRencanaPenugasanInput };
} = {}): IRencanaPenugasanRepository {
  return {
    async findById() {
      return opts.existing ?? null;
    },
    async findAll() {
      return { data: [], total: 0 };
    },
    async findPegawaiSummary() {
      return opts.pegawai ?? null;
    },
    async findFormasiSummary() {
      return opts.formasi ?? null;
    },
    async create() {
      throw new Error("not used");
    },
    async update() {
      throw new Error("not used");
    },
    async delete() {},
    async realisasi(input) {
      if (opts.realisasiSpy) opts.realisasiSpy.calledWith = input;
      return { penugasanBaruId: "pen-baru-1" };
    },
  };
}

describe("RealisasiRencanaPenugasan — use case", () => {
  it("tolak: rencana tidak ditemukan", async () => {
    const useCase = new RealisasiRencanaPenugasan(fakeRepo({ existing: null }), clock);
    const result = await useCase.execute("missing");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("tolak: sudah direalisasikan sebelumnya (idempotency guard)", async () => {
    const spy: { calledWith?: RealisasiRencanaPenugasanInput } = {};
    const useCase = new RealisasiRencanaPenugasan(
      fakeRepo({
        existing: entity({ realisasiPada: new Date("2026-01-01") }),
        pegawai: activePegawai,
        formasi,
        realisasiSpy: spy,
      }),
      clock
    );
    const result = await useCase.execute("rp-1");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
    assert.equal(spy.calledWith, undefined, "repo.realisasi tidak boleh dipanggil");
  });

  it("tolak: slot pegawaiId null (PEGAWAI_BARU) — tidak ada tulisan apa pun", async () => {
    const spy: { calledWith?: RealisasiRencanaPenugasanInput } = {};
    const useCase = new RealisasiRencanaPenugasan(
      fakeRepo({
        existing: entity({
          jenis: JenisRencana.PEGAWAI_BARU,
          pegawaiId: null,
          formasiJabatanId: "formasi-1",
          jumlah: 3,
        }),
        formasi,
        realisasiSpy: spy,
      }),
      clock
    );
    const result = await useCase.execute("rp-1");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "VALIDATION_ERROR");
    assert.equal(spy.calledWith, undefined, "repo.realisasi tidak boleh dipanggil untuk slot pegawaiId null");
  });

  it("tolak: pegawai tidak ditemukan/sudah dihapus", async () => {
    const useCase = new RealisasiRencanaPenugasan(
      fakeRepo({ existing: entity({}), pegawai: null, formasi }),
      clock
    );
    const result = await useCase.execute("rp-1");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("tolak: pegawai tidak AKTIF", async () => {
    const useCase = new RealisasiRencanaPenugasan(
      fakeRepo({
        existing: entity({}),
        pegawai: { ...activePegawai, status: StatusPegawai.NON_AKTIF },
        formasi,
      }),
      clock
    );
    const result = await useCase.execute("rp-1");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "VALIDATION_ERROR");
  });

  it("tolak: formasi tidak ditemukan/sudah dihapus (promosi/mutasi)", async () => {
    const useCase = new RealisasiRencanaPenugasan(
      fakeRepo({ existing: entity({}), pegawai: activePegawai, formasi: null }),
      clock
    );
    const result = await useCase.execute("rp-1");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("lolos: promosi/mutasi — meneruskan tanggalEfektif apa adanya ke repo bila terisi", async () => {
    const spy: { calledWith?: RealisasiRencanaPenugasanInput } = {};
    const tanggalEfektif = new Date("2026-08-01");
    const useCase = new RealisasiRencanaPenugasan(
      fakeRepo({
        existing: entity({ tanggalEfektif }),
        pegawai: activePegawai,
        formasi,
        realisasiSpy: spy,
      }),
      clock
    );
    const result = await useCase.execute("rp-1");
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.penugasanBaruId, "pen-baru-1");
    assert.equal(spy.calledWith?.tanggalEfektif.getTime(), tanggalEfektif.getTime());
    assert.equal(spy.calledWith?.satkerFormasi, "unit-baru");
    assert.equal(spy.calledWith?.realisasiPada.getTime(), clock().getTime());
  });

  it("fallback: tanggalEfektif null → 1 Januari tahun rencana", async () => {
    const spy: { calledWith?: RealisasiRencanaPenugasanInput } = {};
    const useCase = new RealisasiRencanaPenugasan(
      fakeRepo({
        existing: entity({ tahun: 2028, tanggalEfektif: null }),
        pegawai: activePegawai,
        formasi,
        realisasiSpy: spy,
      }),
      clock
    );
    const result = await useCase.execute("rp-1");
    assert.equal(result.ok, true);
    assert.equal(
      spy.calledWith?.tanggalEfektif.getTime(),
      new Date(Date.UTC(2028, 0, 1)).getTime()
    );
  });

  it("lolos: keluar — formasiJabatanId null diteruskan apa adanya, satkerFormasi null", async () => {
    const spy: { calledWith?: RealisasiRencanaPenugasanInput } = {};
    const useCase = new RealisasiRencanaPenugasan(
      fakeRepo({
        existing: entity({ jenis: JenisRencana.KELUAR, formasiJabatanId: null }),
        pegawai: activePegawai,
        realisasiSpy: spy,
      }),
      clock
    );
    const result = await useCase.execute("rp-1");
    assert.equal(result.ok, true);
    assert.equal(spy.calledWith?.formasiJabatanId, null);
    assert.equal(spy.calledWith?.satkerFormasi, null);
  });
});

/** Baris pegawai lengkap untuk field yang dibutuhkan `recordPegawaiChange`. */
function pegawaiSyncFixture(id: string, unitKerjaId: string): Record<string, unknown> {
  return {
    id,
    nip: "123456",
    nipBps: null,
    namaLengkap: "Pegawai Uji",
    email: "pegawai@example.test",
    nomorHp: null,
    foto: null,
    username: null,
    unitKerjaId,
    atasanId: null,
    jabatan: "Statistisi",
    jabatanPenugasan: null,
    jenisJabatan: "FUNGSIONAL",
    jenjangJabatanId: null,
    golongan: "III/a",
    golonganId: null,
    eselon: null,
    status: "AKTIF",
    statusKepegawaian: "PNS",
    tmtCpns: null,
    tmtGolongan: null,
    tmtJabatan: null,
    tanggalMasuk: new Date("2020-01-01"),
    updatedAt: new Date("2026-01-01"),
    deletedAt: null,
  };
}

/**
 * Fake PrismaClient yang meniru semantik commit/rollback `$transaction`:
 * setiap panggilan menyalin store ke staging, menjalankan callback di atas
 * staging, dan hanya menggabungkan staging ke store kalau callback resolve.
 * Kalau callback melempar, staging dibuang — store luar tidak tersentuh.
 */
function fakeTransactionalPrisma(opts: { failChangelog?: boolean } = {}) {
  const store = {
    penugasan: new Map<string, Record<string, unknown>>(),
    pegawai: new Map<string, Record<string, unknown>>(),
    rencana: new Map<string, Record<string, unknown>>(),
    changeLogs: [] as unknown[],
  };
  let nextId = 1;

  function buildTx(staging: typeof store) {
    return {
      penugasanJabatan: {
        findFirst: async ({ where }: { where: { pegawaiId: string; tglSelesai: null } }) => {
          for (const row of staging.penugasan.values()) {
            if (row.pegawaiId === where.pegawaiId && row.tglSelesai === null) return row;
          }
          return null;
        },
        update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const row = { ...(staging.penugasan.get(where.id) as Record<string, unknown>), ...data };
          staging.penugasan.set(where.id, row);
          return row;
        },
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const id = `pen-${nextId++}`;
          const row = { id, ...data };
          staging.penugasan.set(id, row);
          return row;
        },
      },
      pegawai: {
        findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
          const row = staging.pegawai.get(where.id);
          if (!row) throw new Error(`pegawai ${where.id} tidak ditemukan`);
          return row;
        },
        update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const row = { ...(staging.pegawai.get(where.id) as Record<string, unknown>), ...data };
          staging.pegawai.set(where.id, row);
          return row;
        },
      },
      rencanaPenugasan: {
        update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const row = { ...(staging.rencana.get(where.id) as Record<string, unknown>), ...data };
          staging.rencana.set(where.id, row);
          return row;
        },
        updateMany: async ({
          where,
          data,
        }: {
          where: { id: string; realisasiPada?: Date | null };
          data: Record<string, unknown>;
        }) => {
          // Compare-and-swap: hanya tulis kalau realisasiPada masih null.
          const row = staging.rencana.get(where.id);
          const realisasiPada = row?.realisasiPada ?? null;
          if (realisasiPada !== null) return { count: 0 };
          staging.rencana.set(where.id, { ...row, ...data });
          return { count: 1 };
        },
      },
      unitKerja: {
        findUniqueOrThrow: async ({ where }: { where: { id: string } }) => ({
          id: where.id,
          code: where.id,
          kodeBps: null,
          name: `Unit ${where.id}`,
        }),
      },
      pegawaiChangeLog: {
        create: async (args: { data: Record<string, unknown> }) => {
          if (opts.failChangelog) throw new Error("changelog boom");
          staging.changeLogs.push(args.data);
          return args.data;
        },
      },
      $executeRaw: async () => 0,
    };
  }

  const prisma = {
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) => {
      const staging = {
        penugasan: new Map(store.penugasan),
        pegawai: new Map(store.pegawai),
        rencana: new Map(store.rencana),
        changeLogs: [...store.changeLogs],
      };
      const result = await cb(buildTx(staging));
      // Commit — hanya sampai di sini kalau callback resolve tanpa melempar.
      store.penugasan = staging.penugasan;
      store.pegawai = staging.pegawai;
      store.rencana = staging.rencana;
      store.changeLogs = staging.changeLogs;
      return result;
    },
  } as unknown as PrismaClient;

  return { prisma, store };
}

describe("PrismaRencanaPenugasanRepository.realisasi", () => {
  it("promosi satker sama: penugasan lama tertutup (hari sebelum tanggalEfektif), penugasan baru dibuat, unitKerjaId TIDAK berubah, TIDAK ada changelog", async () => {
    const { prisma, store } = fakeTransactionalPrisma();
    store.penugasan.set("pen-lama", { id: "pen-lama", pegawaiId: "peg-1", tglSelesai: null });
    store.pegawai.set("peg-1", { id: "peg-1", unitKerjaId: "unit-a" });
    store.rencana.set("rp-1", { id: "rp-1" });

    const repo = new PrismaRencanaPenugasanRepository(prisma);
    const tanggalEfektif = new Date("2026-08-01T00:00:00.000Z");
    const out = await repo.realisasi({
      id: "rp-1",
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
      satkerFormasi: "unit-a", // satker sama dengan unitKerjaId pegawai
      tanggalEfektif,
      realisasiPada: new Date("2026-08-01T00:00:00.000Z"),
    });

    assert.equal(out.penugasanBaruId !== null, true);
    const lama = store.penugasan.get("pen-lama") as { tglSelesai: Date };
    assert.equal(lama.tglSelesai.toISOString().slice(0, 10), "2026-07-31");
    const baru = store.penugasan.get(out.penugasanBaruId as string) as { tglMulai: Date; pegawaiId: string };
    assert.equal(baru.pegawaiId, "peg-1");
    assert.equal(baru.tglMulai.getTime(), tanggalEfektif.getTime());
    assert.equal((store.pegawai.get("peg-1") as { unitKerjaId: string }).unitKerjaId, "unit-a");
    assert.equal(store.changeLogs.length, 0, "satker tidak berubah — tidak ada changelog");
    assert.equal(
      (store.rencana.get("rp-1") as { realisasiPenugasanId: string | null }).realisasiPenugasanId,
      out.penugasanBaruId
    );
  });

  it("mutasi lintas satker: unitKerjaId berubah DAN changelog tercatat", async () => {
    const { prisma, store } = fakeTransactionalPrisma();
    store.pegawai.set("peg-1", pegawaiSyncFixture("peg-1", "unit-lama"));
    store.rencana.set("rp-1", { id: "rp-1" });

    const repo = new PrismaRencanaPenugasanRepository(prisma);
    await repo.realisasi({
      id: "rp-1",
      pegawaiId: "peg-1",
      formasiJabatanId: "formasi-1",
      satkerFormasi: "unit-baru",
      tanggalEfektif: new Date("2026-08-01"),
      realisasiPada: new Date("2026-08-01"),
    });

    assert.equal((store.pegawai.get("peg-1") as { unitKerjaId: string }).unitKerjaId, "unit-baru");
    assert.equal(store.changeLogs.length, 1);
  });

  it("keluar: penugasan aktif tertutup, tidak ada penugasan baru, status pegawai tidak tersentuh", async () => {
    const { prisma, store } = fakeTransactionalPrisma();
    store.penugasan.set("pen-lama", { id: "pen-lama", pegawaiId: "peg-1", tglSelesai: null });
    store.pegawai.set("peg-1", { id: "peg-1", unitKerjaId: "unit-a", status: "AKTIF" });
    store.rencana.set("rp-1", { id: "rp-1" });

    const repo = new PrismaRencanaPenugasanRepository(prisma);
    const out = await repo.realisasi({
      id: "rp-1",
      pegawaiId: "peg-1",
      formasiJabatanId: null,
      satkerFormasi: null,
      tanggalEfektif: new Date("2026-08-01"),
      realisasiPada: new Date("2026-08-01"),
    });

    assert.equal(out.penugasanBaruId, null);
    const lama = store.penugasan.get("pen-lama") as { tglSelesai: Date };
    assert.equal(lama.tglSelesai.toISOString().slice(0, 10), "2026-07-31");
    assert.equal((store.pegawai.get("peg-1") as { status: string }).status, "AKTIF");
    assert.equal(store.penugasan.size, 1, "tidak ada penugasan baru dibuat");
  });

  it("atomisitas: changelog melempar di tengah transaksi → TIDAK ADA yang tersimpan (pegawai, penugasan, rencana tetap seperti semula)", async () => {
    const { prisma, store } = fakeTransactionalPrisma({ failChangelog: true });
    store.pegawai.set("peg-1", pegawaiSyncFixture("peg-1", "unit-lama"));
    store.rencana.set("rp-1", { id: "rp-1" });

    const repo = new PrismaRencanaPenugasanRepository(prisma);
    await assert.rejects(() =>
      repo.realisasi({
        id: "rp-1",
        pegawaiId: "peg-1",
        formasiJabatanId: "formasi-1",
        satkerFormasi: "unit-baru",
        tanggalEfektif: new Date("2026-08-01"),
        realisasiPada: new Date("2026-08-01"),
      })
    );

    assert.equal((store.pegawai.get("peg-1") as { unitKerjaId: string }).unitKerjaId, "unit-lama");
    assert.equal(store.penugasan.size, 0, "penugasan baru yang sudah dibuat sebelum error TIDAK bertahan");
    assert.equal(
      (store.rencana.get("rp-1") as { realisasiPenugasanId?: string }).realisasiPenugasanId,
      undefined
    );
    assert.equal(store.changeLogs.length, 0);
  });
});

const routeMocks = hoisted(() => ({
  requireWrite: vi.fn(),
  execute: vi.fn(),
}));

vi.mock("@/shared/lib/authz", () => ({
  requireWrite: routeMocks.requireWrite,
}));

vi.mock("@/application/composition/rencana-penugasan", () => ({
  resolveRealisasiRencanaPenugasanUseCase: () => ({ execute: routeMocks.execute }),
}));

describe("POST /api/v1/rencana-penugasan/[id]/realisasi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routeMocks.requireWrite.mockResolvedValue({ user: { id: "user-1", role: "ADMIN" } });
  });

  it("200 — envelope sukses", async () => {
    const { NextRequest } = await import("next/server");
    const { POST } = await import("../src/app/api/v1/rencana-penugasan/[id]/realisasi/route");
    routeMocks.execute.mockResolvedValue({ ok: true, value: { penugasanBaruId: "pen-1" } });

    const res = await POST(new NextRequest("http://test/api", { method: "POST" }), {
      params: Promise.resolve({ id: "rp-1" }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, { success: true, data: { penugasanBaruId: "pen-1" } });
    assert.equal(routeMocks.execute.mock.calls[0]?.[0], "rp-1");
  });

  it("409 — sudah direalisasikan (ConflictError)", async () => {
    const { NextRequest } = await import("next/server");
    const { POST } = await import("../src/app/api/v1/rencana-penugasan/[id]/realisasi/route");
    const { ConflictError } = await import("../src/core/errors/domain-error");
    routeMocks.execute.mockResolvedValue({ ok: false, error: new ConflictError("sudah direalisasikan") });

    const res = await POST(new NextRequest("http://test/api", { method: "POST" }), {
      params: Promise.resolve({ id: "rp-1" }),
    });
    assert.equal(res.status, 409);
  });

  it("403 — bukan ADMIN/SUPER_ADMIN", async () => {
    const { NextRequest } = await import("next/server");
    const { POST } = await import("../src/app/api/v1/rencana-penugasan/[id]/realisasi/route");
    const { AuthorizationError } = await import("../src/core/errors/domain-error");
    routeMocks.requireWrite.mockRejectedValue(new AuthorizationError());

    const res = await POST(new NextRequest("http://test/api", { method: "POST" }), {
      params: Promise.resolve({ id: "rp-1" }),
    });
    assert.equal(res.status, 403);
  });
});
