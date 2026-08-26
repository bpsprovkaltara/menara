/**
 * Unit test: TandaiSlotKepala & TetapkanKepalaSatker.
 *
 * Kedua use case ini menulis kolom yang menentukan scope data role KEPALA
 * (`unit_kerja.kepala_id`), jadi yang diuji bukan cuma happy path tapi juga
 * setiap jalan pintas yang bisa memberi akses ke orang yang salah:
 *
 * - slot kepala milik satker lain tidak boleh ditandai;
 * - kepala tidak boleh ditetapkan sebelum slot kepalanya ditandai;
 * - pegawai yang tidak sedang mengisi slot itu tidak boleh jadi kepala —
 *   inilah yang membuat "penetapan hanya lewat peta jabatan" punya gigi,
 *   bukan sekadar konvensi UI;
 * - pencabutan (`null`) selalu boleh, tanpa syarat penugasan, supaya akses
 *   bisa dicabut cepat saat darurat;
 * - setiap penulisan menghasilkan satu baris audit di transaksi yang sama.
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { TandaiSlotKepala } from "../src/core/use-cases/unit-kerja/TandaiSlotKepala";
import { TetapkanKepalaSatker } from "../src/core/use-cases/unit-kerja/TetapkanKepalaSatker";
import type { IUnitKerjaRepository } from "../src/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "../src/core/entities/UnitKerja";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/core/errors/domain-error";
import { StatusPegawai, type PrismaClient } from "../src/generated/prisma/client";

const UNIT_ID = "unit-nunukan";
const FORMASI_KEPALA = "formasi-kepala-nunukan";
const PEGAWAI_ID = "pegawai-budi";

function unitEntity(overrides: Partial<Parameters<typeof UnitKerja.reconstitute>[0]> = {}) {
  return UnitKerja.reconstitute({
    id: UNIT_ID,
    code: "6504",
    name: "BPS Kabupaten Nunukan",
    level: 1,
    parentId: null,
    kepalaId: null,
    formasiKepalaId: null,
    sortOrder: 1,
    kodeBps: "6504",
    kodeOrg: "92800",
    jenisSatker: "KABUPATEN",
    createdById: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    deletedAt: null,
    ...overrides,
  });
}

function fakeRepo(entity: UnitKerja | null = unitEntity()): IUnitKerjaRepository {
  return {
    async findById() {
      return entity;
    },
    async findByCode() {
      return null;
    },
    async findAll() {
      return { data: [], total: 0 };
    },
    async create() {
      throw new Error("tidak dipakai");
    },
    async update() {
      throw new Error("tidak dipakai");
    },
    async delete() {},
    async findActiveDependents() {
      return { hasChildUnit: false, hasPegawai: false };
    },
  };
}

type Written = {
  updates: Array<Record<string, unknown>>;
  audits: Array<{ entity: string; entityId: string; action: string; actorId: string | null }>;
};

function fakePrisma(opts: {
  unit?: {
    id: string;
    kepalaId: string | null;
    formasiKepalaId: string | null;
  } | null;
  formasi?: { id: string; satkerId: string; namaJabatan: string } | null;
  pegawai?: { id: string; namaLengkap: string; status: StatusPegawai } | null;
  penugasan?: Array<{ pegawaiId: string; tglMulai: Date | null; tglSelesai: Date | null }>;
  written: Written;
}): PrismaClient {
  const unit =
    opts.unit === undefined
      ? { id: UNIT_ID, kepalaId: null, formasiKepalaId: null }
      : opts.unit;

  return {
    unitKerja: {
      findFirst: async () => unit,
    },
    formasiJabatan: {
      findFirst: async () => opts.formasi ?? null,
    },
    pegawai: {
      findFirst: async () => opts.pegawai ?? null,
    },
    penugasanJabatan: {
      findMany: async () => opts.penugasan ?? [],
    },
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        unitKerja: {
          update: async (args: { data: Record<string, unknown> }) => {
            opts.written.updates.push(args.data);
            return { id: UNIT_ID, ...args.data };
          },
        },
        auditLog: {
          create: async (args: {
            data: { entity: string; entityId: string; action: string; actorId: string | null };
          }) => {
            opts.written.audits.push(args.data);
            return args.data;
          },
        },
      }),
  } as unknown as PrismaClient;
}

function emptyWritten(): Written {
  return { updates: [], audits: [] };
}

describe("TandaiSlotKepala", () => {
  it("menandai formasi milik satker itu sebagai slot kepala dan mencatat audit", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      formasi: {
        id: FORMASI_KEPALA,
        satkerId: UNIT_ID,
        namaJabatan: "Kepala BPS Kabupaten Kota",
      },
      written,
    });

    const result = await new TandaiSlotKepala(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      formasiJabatanId: FORMASI_KEPALA,
      actorId: "user-admin",
    });

    assert.equal(result.ok, true);
    assert.deepEqual(written.updates, [{ formasiKepalaId: FORMASI_KEPALA }]);
    assert.equal(written.audits.length, 1);
    assert.equal(written.audits[0].entity, "unit_kerja");
    assert.equal(written.audits[0].entityId, UNIT_ID);
    assert.equal(written.audits[0].actorId, "user-admin");
  });

  it("menolak formasi milik satker lain", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      formasi: {
        id: "formasi-malinau",
        satkerId: "unit-malinau",
        namaJabatan: "Kepala BPS Kabupaten Kota",
      },
      written,
    });

    const result = await new TandaiSlotKepala(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      formasiJabatanId: "formasi-malinau",
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.deepEqual(written.updates, []);
    assert.deepEqual(written.audits, []);
  });

  it("menolak unit yang tidak ada", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({ unit: null, written });

    const result = await new TandaiSlotKepala(prisma, fakeRepo(null)).execute({
      unitKerjaId: "unit-hantu",
      formasiJabatanId: FORMASI_KEPALA,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof NotFoundError);
    assert.deepEqual(written.updates, []);
  });

  it("menolak formasi yang tidak ada atau sudah dihapus", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({ formasi: null, written });

    const result = await new TandaiSlotKepala(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      formasiJabatanId: "formasi-hantu",
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof NotFoundError);
    assert.deepEqual(written.updates, []);
  });

  it("mencabut penanda saat formasiJabatanId null", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      unit: { id: UNIT_ID, kepalaId: null, formasiKepalaId: FORMASI_KEPALA },
      written,
    });

    const result = await new TandaiSlotKepala(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      formasiJabatanId: null,
    });

    assert.equal(result.ok, true);
    assert.deepEqual(written.updates, [{ formasiKepalaId: null }]);
    assert.equal(written.audits.length, 1);
  });
});

describe("TetapkanKepalaSatker", () => {
  const pada = new Date("2026-08-23T00:00:00.000Z");

  it("menetapkan pegawai yang sedang mengisi slot kepala", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      unit: { id: UNIT_ID, kepalaId: null, formasiKepalaId: FORMASI_KEPALA },
      pegawai: { id: PEGAWAI_ID, namaLengkap: "Budi Santoso", status: StatusPegawai.AKTIF },
      penugasan: [{ pegawaiId: PEGAWAI_ID, tglMulai: new Date("2026-01-01"), tglSelesai: null }],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      actorId: "user-admin",
      pada,
    });

    assert.equal(result.ok, true);
    assert.deepEqual(written.updates, [{ kepalaId: PEGAWAI_ID }]);
    assert.equal(written.audits.length, 1);
    assert.equal(written.audits[0].entity, "unit_kerja");
  });

  it("menolak pegawai yang tidak sedang mengisi slot kepala", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      unit: { id: UNIT_ID, kepalaId: null, formasiKepalaId: FORMASI_KEPALA },
      pegawai: { id: PEGAWAI_ID, namaLengkap: "Budi Santoso", status: StatusPegawai.AKTIF },
      penugasan: [{ pegawaiId: "pegawai-lain", tglMulai: new Date("2026-01-01"), tglSelesai: null }],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      pada,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ConflictError);
    assert.deepEqual(written.updates, []);
  });

  it("menolak penugasan yang sudah berakhir sebelum tanggal acuan", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      unit: { id: UNIT_ID, kepalaId: null, formasiKepalaId: FORMASI_KEPALA },
      pegawai: { id: PEGAWAI_ID, namaLengkap: "Budi Santoso", status: StatusPegawai.AKTIF },
      penugasan: [
        {
          pegawaiId: PEGAWAI_ID,
          tglMulai: new Date("2025-01-01"),
          tglSelesai: new Date("2026-06-30"),
        },
      ],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      pada,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ConflictError);
    assert.deepEqual(written.updates, []);
  });

  it("menolak bila slot kepala belum ditandai", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      unit: { id: UNIT_ID, kepalaId: null, formasiKepalaId: null },
      pegawai: { id: PEGAWAI_ID, namaLengkap: "Budi Santoso", status: StatusPegawai.AKTIF },
      penugasan: [{ pegawaiId: PEGAWAI_ID, tglMulai: null, tglSelesai: null }],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      pada,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.deepEqual(written.updates, []);
  });

  it("menolak pegawai nonaktif walau mengisi slot", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      unit: { id: UNIT_ID, kepalaId: null, formasiKepalaId: FORMASI_KEPALA },
      pegawai: { id: PEGAWAI_ID, namaLengkap: "Budi Santoso", status: StatusPegawai.CUTI },
      penugasan: [{ pegawaiId: PEGAWAI_ID, tglMulai: null, tglSelesai: null }],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      pada,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.deepEqual(written.updates, []);
  });

  it("mencabut kepala tanpa syarat penugasan", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      unit: { id: UNIT_ID, kepalaId: PEGAWAI_ID, formasiKepalaId: null },
      penugasan: [],
      written,
    });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo()).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: null,
      actorId: "user-admin",
      pada,
    });

    assert.equal(result.ok, true);
    assert.deepEqual(written.updates, [{ kepalaId: null }]);
    assert.equal(written.audits.length, 1);
  });

  it("menolak unit yang tidak ada", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({ unit: null, written });

    const result = await new TetapkanKepalaSatker(prisma, fakeRepo(null)).execute({
      unitKerjaId: "unit-hantu",
      pegawaiId: PEGAWAI_ID,
      pada,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof NotFoundError);
    assert.deepEqual(written.updates, []);
  });
});
