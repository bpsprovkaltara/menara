/**
 * Unit test: TetapkanKepalaUnit — `unit_kerja.kepala_id` menentukan scope
 * data role KEPALA, jadi setiap jalan pintas yang memberi akses ke orang yang
 * salah diuji. Pencabutan selalu boleh; setiap penulisan beraudit.
 */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { TetapkanKepalaUnit } from "../src/core/use-cases/unit-kerja/TetapkanKepalaUnit";
import type { IUnitKerjaRepository } from "../src/core/repositories/IUnitKerjaRepository";
import type { IUnitKerjaKepalaStore } from "../src/core/repositories/IUnitKerjaKepalaStore";
import { UnitKerja } from "../src/core/entities/UnitKerja";
import { ConflictError, NotFoundError, ValidationError } from "../src/core/errors/domain-error";
import { StatusPegawai } from "../src/generated/prisma/enums";

const UNIT = "nnk";
const JABATAN_KEPALA = "jab-kepala-kab";

function unitEntity() {
  return UnitKerja.reconstitute({
    id: UNIT, code: "6504", name: "BPS Kabupaten Nunukan", level: 2, parentId: "prov",
    kepalaId: null, sortOrder: 1, kodeBps: "6504", kodeOrg: "92800", wilayah: "Kab. Nunukan",
    jabatanKepalaId: JABATAN_KEPALA, kotaPenetapan: null, jenisSatker: "KABUPATEN", createdById: null,
    createdAt: new Date("2026-01-01"), updatedAt: new Date("2026-01-01"), deletedAt: null,
  });
}

function fakeRepo(): IUnitKerjaRepository {
  return {
    async findById() { return unitEntity(); },
    async findByCode() { return null; },
    async findAll() { return { data: [], total: 0 }; },
    async create() { throw new Error("tidak dipakai"); },
    async update() { throw new Error("tidak dipakai"); },
    async delete() {},
    async findActiveDependents() { return { hasChildUnit: false, hasPegawai: false }; },
    async findJabatanUntukKepalaUnit() { return null; },
  };
}

type Pegawai = NonNullable<Awaited<ReturnType<IUnitKerjaKepalaStore["findPegawai"]>>>;

function fakeStore(opts: {
  unit?: { id: string; kepalaId: string | null; jabatanKepalaId: string | null } | null;
  pegawai?: Pegawai | null;
}) {
  const tulis: Array<{ kepalaId: string | null; audit: unknown }> = [];
  const store: IUnitKerjaKepalaStore = {
    async findUnitKerjaAktif() {
      return opts.unit === undefined ? { id: UNIT, kepalaId: null, jabatanKepalaId: JABATAN_KEPALA } : opts.unit;
    },
    async findPegawai() {
      return opts.pegawai === undefined
        ? { id: "p1", namaLengkap: "Kepala", status: StatusPegawai.AKTIF, unitKerjaId: UNIT, jabatanId: JABATAN_KEPALA }
        : opts.pegawai;
    },
    async tetapkanKepalaDenganAudit(_unit, kepalaId, audit) { tulis.push({ kepalaId, audit }); },
  };
  return { store, tulis };
}

describe("TetapkanKepalaUnit", () => {
  it("menetapkan pegawai aktif yang terdaftar di unit dan berjabatan kepala unit", async () => {
    const { store, tulis } = fakeStore({});
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1", actorId: "u1" });
    assert.equal(hasil.ok, true);
    assert.equal(tulis.length, 1);
    assert.equal(tulis[0].kepalaId, "p1");
  });

  it("unit tidak ada → NotFound", async () => {
    const { store } = fakeStore({ unit: null });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });

  it("unit belum punya jabatan kepala → Validation", async () => {
    const { store, tulis } = fakeStore({ unit: { id: UNIT, kepalaId: null, jabatanKepalaId: null } });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
    assert.equal(tulis.length, 0);
  });

  it("pegawai tidak ada → NotFound", async () => {
    const { store } = fakeStore({ pegawai: null });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });

  it("pegawai tidak aktif → Validation", async () => {
    const { store } = fakeStore({ pegawai: { id: "p1", namaLengkap: "X", status: StatusPegawai.PENSIUN, unitKerjaId: UNIT, jabatanId: JABATAN_KEPALA } });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof ValidationError);
  });

  it("pegawai dari satker lain tidak dapat memimpin BPS Nunukan → Conflict", async () => {
    const { store } = fakeStore({ pegawai: { id: "p1", namaLengkap: "X", status: StatusPegawai.AKTIF, unitKerjaId: "trk", jabatanId: JABATAN_KEPALA } });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
  });

  it("jabatan resmi bukan jabatan kepala unit → Conflict", async () => {
    const { store, tulis } = fakeStore({ pegawai: { id: "p1", namaLengkap: "X", status: StatusPegawai.AKTIF, unitKerjaId: UNIT, jabatanId: "jab-kasubbag" } });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: "p1" });
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.equal(tulis.length, 0);
  });

  it("pencabutan tanpa syarat, meski unit belum punya jabatan kepala", async () => {
    const { store, tulis } = fakeStore({ unit: { id: UNIT, kepalaId: "p-lama", jabatanKepalaId: null }, pegawai: null });
    const hasil = await new TetapkanKepalaUnit(fakeRepo(), store).execute({ unitKerjaId: UNIT, pegawaiId: null });
    assert.equal(hasil.ok, true);
    assert.equal(tulis[0].kepalaId, null);
  });
});
