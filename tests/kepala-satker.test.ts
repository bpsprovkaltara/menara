/**
 * Unit test: TetapkanKepalaSatker.
 *
 * `unit_kerja.kepala_id` menentukan scope data role KEPALA, jadi yang diuji
 * bukan cuma happy path tapi setiap jalan pintas yang bisa memberi akses ke
 * orang yang salah:
 *
 * - pegawai yang tidak sedang mengisi kursi kepala tidak boleh jadi kepala —
 *   inilah yang membuat "penetapan hanya lewat peta jabatan" punya gigi;
 * - kepala tidak bisa ditetapkan sebelum satker punya formasi jabatan kepala;
 * - pencabutan (`null`) selalu boleh, tanpa syarat penugasan;
 * - setiap penulisan menghasilkan satu baris audit di transaksi yang sama.
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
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
const pada = new Date("2026-08-23T00:00:00.000Z");

function unitEntity(
  overrides: Partial<Parameters<typeof UnitKerja.reconstitute>[0]> = {}
) {
  return UnitKerja.reconstitute({
    id: UNIT_ID,
    code: "6504",
    name: "BPS Kabupaten Nunukan",
    level: 1,
    parentId: null,
    kepalaId: null,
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
  audits: Array<{
    entity: string;
    entityId: string;
    action: string;
    actorId: string | null;
    catatan?: string | null;
  }>;
};

function emptyWritten(): Written {
  return { updates: [], audits: [] };
}

function fakePrisma(opts: {
  unit?: { id: string; kepalaId: string | null } | null;
  kursiKepala?: { id: string } | null;
  pegawai?: { id: string; namaLengkap: string; status: StatusPegawai } | null;
  penugasan?: Array<{
    pegawaiId: string;
    tglMulai: Date | null;
    tglSelesai: Date | null;
  }>;
  written: Written;
}): PrismaClient {
  const unit =
    opts.unit === undefined ? { id: UNIT_ID, kepalaId: null } : opts.unit;
  const kursiKepala =
    opts.kursiKepala === undefined ? { id: FORMASI_KEPALA } : opts.kursiKepala;

  return {
    unitKerja: {
      findFirst: async () => unit,
    },
    formasiJabatan: {
      // Regresi: TandaiSlotKepala (dihapus) dulu punya test eksplisit
      // "menolak formasi milik satker lain". Boundary itu sekarang cuma
      // hidup di klausa `where` ini — assert di sini supaya kalau
      // implementasi melonggarkan/menghapus salah satu klausa, test gagal
      // alih-alih diam-diam lolos.
      findFirst: async (args: {
        where: {
          satkerId: string;
          deletedAt: null;
          jabatan: { kepalaSatker: true };
        };
      }) => {
        assert.equal(args.where.satkerId, UNIT_ID);
        assert.equal(args.where.deletedAt, null);
        assert.equal(args.where.jabatan.kepalaSatker, true);
        return kursiKepala;
      },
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
            data: {
              entity: string;
              entityId: string;
              action: string;
              actorId: string | null;
              catatan?: string | null;
            };
          }) => {
            opts.written.audits.push(args.data);
            return args.data;
          },
        },
      }),
  } as unknown as PrismaClient;
}

describe("TetapkanKepalaSatker", () => {
  it("menetapkan pegawai yang sedang mengisi jabatan kepala satker", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.AKTIF,
      },
      penugasan: [
        { pegawaiId: PEGAWAI_ID, tglMulai: new Date("2026-01-01"), tglSelesai: null },
      ],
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
    assert.equal(written.audits[0].entityId, UNIT_ID);
    assert.equal(written.audits[0].actorId, "user-admin");
    assert.equal(written.audits[0].catatan, "Kepala satker ditetapkan.");
  });

  it("menolak pegawai yang tidak sedang mengisi jabatan kepala", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.AKTIF,
      },
      penugasan: [
        { pegawaiId: "pegawai-lain", tglMulai: new Date("2026-01-01"), tglSelesai: null },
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

  it("menolak penugasan yang sudah berakhir sebelum tanggal acuan", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.AKTIF,
      },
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

  it("menolak bila satker belum punya formasi jabatan kepala", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      kursiKepala: null,
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.AKTIF,
      },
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

  it("menolak pegawai nonaktif walau mengisi kursi kepala", async () => {
    const written = emptyWritten();
    const prisma = fakePrisma({
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.CUTI,
      },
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
      unit: { id: UNIT_ID, kepalaId: PEGAWAI_ID },
      kursiKepala: null,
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
    assert.equal(written.audits[0].catatan, "Kepala satker dicabut.");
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
