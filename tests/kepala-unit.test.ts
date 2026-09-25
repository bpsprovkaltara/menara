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
 *
 * Boundary klausa where (satkerId/deletedAt/kepalaSatker) dan penulisan
 * audit `entity`/`entityId` diuji di PrismaUnitKerjaKepalaStore.
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { TetapkanKepalaSatker } from "../src/core/use-cases/unit-kerja/TetapkanKepalaSatker";
import type { IUnitKerjaRepository } from "../src/core/repositories/IUnitKerjaRepository";
import type { IUnitKerjaKepalaStore } from "../src/core/repositories/IUnitKerjaKepalaStore";
import { UnitKerja } from "../src/core/entities/UnitKerja";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/core/errors/domain-error";
import { StatusPegawai } from "../src/generated/prisma/enums";
import type { PrismaClient } from "../src/generated/prisma/client";
import { PrismaUnitKerjaKepalaStore } from "../src/infrastructure/database/repositories/PrismaUnitKerjaKepalaStore";

const asPrisma = (fake: object) => fake as unknown as PrismaClient;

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
  updates: Array<{ kepalaId: string | null }>;
  audits: Array<{
    action: string;
    actorId: string | null;
    catatan?: string | null;
    before: object | null;
    after: object | null;
  }>;
};

function emptyWritten(): Written {
  return { updates: [], audits: [] };
}

function fakeStore(opts: {
  unit?: { id: string; kepalaId: string | null } | null;
  kursiKepala?: { id: string } | null;
  pegawai?: { id: string; namaLengkap: string; status: StatusPegawai } | null;
  penugasan?: Array<{
    pegawaiId: string;
    tglMulai: Date | null;
    tglSelesai: Date | null;
  }>;
  written: Written;
}): IUnitKerjaKepalaStore {
  const unit =
    opts.unit === undefined ? { id: UNIT_ID, kepalaId: null } : opts.unit;
  const kursiKepala =
    opts.kursiKepala === undefined ? { id: FORMASI_KEPALA } : opts.kursiKepala;

  return {
    async findUnitKerjaAktif() {
      return unit;
    },
    async findKursiKepalaSatker(unitKerjaId) {
      // Boundary kursi kepala: hanya formasi satker ini yang dipilih —
      // port menerima unitKerjaId, implementasi menegakkan klausa satker.
      assert.equal(unitKerjaId, UNIT_ID);
      return kursiKepala;
    },
    async findPegawai() {
      return opts.pegawai ?? null;
    },
    async findPenugasanKursi(formasiJabatanId) {
      assert.equal(formasiJabatanId, FORMASI_KEPALA);
      return opts.penugasan ?? [];
    },
    async tetapkanKepalaDenganAudit(unitKerjaId, kepalaId, audit) {
      assert.equal(unitKerjaId, UNIT_ID);
      opts.written.updates.push({ kepalaId });
      opts.written.audits.push(audit);
    },
  };
}

describe("TetapkanKepalaSatker", () => {
  it("menetapkan pegawai yang sedang mengisi jabatan kepala satker", async () => {
    const written = emptyWritten();
    const store = fakeStore({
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

    const result = await new TetapkanKepalaSatker(fakeRepo(), store).execute({
      unitKerjaId: UNIT_ID,
      pegawaiId: PEGAWAI_ID,
      actorId: "user-admin",
      pada,
    });

    assert.equal(result.ok, true);
    assert.deepEqual(written.updates, [{ kepalaId: PEGAWAI_ID }]);
    assert.equal(written.audits.length, 1);
    assert.equal(written.audits[0].action, "UPDATE");
    assert.equal(written.audits[0].actorId, "user-admin");
    assert.equal(written.audits[0].catatan, "Kepala satker ditetapkan.");
  });

  it("menolak pegawai yang tidak sedang mengisi jabatan kepala", async () => {
    const written = emptyWritten();
    const store = fakeStore({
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

    const result = await new TetapkanKepalaSatker(fakeRepo(), store).execute({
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
    const store = fakeStore({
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

    const result = await new TetapkanKepalaSatker(fakeRepo(), store).execute({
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
    const store = fakeStore({
      kursiKepala: null,
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.AKTIF,
      },
      penugasan: [{ pegawaiId: PEGAWAI_ID, tglMulai: null, tglSelesai: null }],
      written,
    });

    const result = await new TetapkanKepalaSatker(fakeRepo(), store).execute({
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
    const store = fakeStore({
      pegawai: {
        id: PEGAWAI_ID,
        namaLengkap: "Budi Santoso",
        status: StatusPegawai.CUTI,
      },
      penugasan: [{ pegawaiId: PEGAWAI_ID, tglMulai: null, tglSelesai: null }],
      written,
    });

    const result = await new TetapkanKepalaSatker(fakeRepo(), store).execute({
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
    const store = fakeStore({
      unit: { id: UNIT_ID, kepalaId: PEGAWAI_ID },
      kursiKepala: null,
      penugasan: [],
      written,
    });

    const result = await new TetapkanKepalaSatker(fakeRepo(), store).execute({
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
    const store = fakeStore({ unit: null, written });

    const result = await new TetapkanKepalaSatker(fakeRepo(null), store).execute({
      unitKerjaId: "unit-hantu",
      pegawaiId: PEGAWAI_ID,
      pada,
    });

    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.error instanceof NotFoundError);
    assert.deepEqual(written.updates, []);
  });
});

describe("PrismaUnitKerjaKepalaStore", () => {
  it("hanya memilih formasi kepala milik satker itu yang aktif dan berflag kepalaSatker", async () => {
    const wheres: unknown[] = [];
    const prisma = asPrisma({
      formasiJabatan: {
        findFirst: async (args: { where: unknown }) => {
          wheres.push(args.where);
          return { id: FORMASI_KEPALA };
        },
      },
    });

    const kursi = await new PrismaUnitKerjaKepalaStore(prisma).findKursiKepalaSatker(
      UNIT_ID
    );

    assert.equal(kursi?.id, FORMASI_KEPALA);
    // Regresi: TandaiSlotKepala (dihapus) dulu punya test eksplisit
    // "menolak formasi milik satker lain". Boundary itu sekarang hidup di
    // klausa where ini — assert supaya kalau implementasi melonggarkan atau
    // menghapus salah satu klausa, test gagal alih-alih diam-diam lolos.
    assert.deepEqual(wheres[0], {
      satkerId: UNIT_ID,
      deletedAt: null,
      jabatan: { kepalaSatker: true },
    });
  });

  it("menulis kepalaId dan audit unit_kerja dalam satu transaksi", async () => {
    const urutanTulis: string[] = [];
    const updates: Array<{ where: unknown; data: unknown }> = [];
    const audits: Array<Record<string, unknown>> = [];
    const tx = {
      unitKerja: {
        update: async (args: { where: unknown; data: unknown }) => {
          urutanTulis.push("update");
          updates.push(args);
          return {};
        },
      },
      auditLog: {
        create: async (args: { data: Record<string, unknown> }) => {
          urutanTulis.push("audit");
          audits.push(args.data);
          return {};
        },
      },
    };
    const prisma = asPrisma({
      $transaction: async (cb: (tx: unknown) => Promise<unknown>) => cb(tx),
    });

    await new PrismaUnitKerjaKepalaStore(prisma).tetapkanKepalaDenganAudit(
      UNIT_ID,
      PEGAWAI_ID,
      { action: "UPDATE", actorId: "user-admin", before: null, after: null }
    );

    assert.deepEqual(updates[0], {
      where: { id: UNIT_ID },
      data: { kepalaId: PEGAWAI_ID },
    });
    assert.equal(audits.length, 1);
    assert.equal(audits[0].entity, "unit_kerja");
    assert.equal(audits[0].entityId, UNIT_ID);
    assert.equal(audits[0].action, "UPDATE");
    assert.equal(audits[0].actorId, "user-admin");
    // Keduanya lewat tx yang sama — bukan dua koneksi terpisah.
    assert.deepEqual(urutanTulis, ["update", "audit"]);
  });
});
