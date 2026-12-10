import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { UpdateUnitKerja } from "../src/core/use-cases/unit-kerja/UpdateUnitKerja";
import { UnitKerja } from "../src/core/entities/UnitKerja";
import type { IUnitKerjaRepository } from "../src/core/repositories/IUnitKerjaRepository";
import { ValidationError } from "../src/core/errors/domain-error";

function unit() {
  return UnitKerja.reconstitute({
    id: "nnk",
    code: "6504",
    name: "BPS Kabupaten Nunukan",
    level: 2,
    parentId: "kaltara",
    kepalaId: null,
    sortOrder: 1,
    kodeBps: "6504",
    kodeOrg: "92800",
    wilayah: "Kab. Nunukan",
    jabatanKepalaId: "jab-kabkot",
    kotaPenetapan: null,
    jenisSatker: "KABUPATEN",
    createdById: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    deletedAt: null,
  });
}

/** Baris lama: kolom yang justru diisi lewat panel masih kosong. */
function unitBelumLengkap() {
  return UnitKerja.reconstitute({
    ...unit().toJSON(),
    wilayah: null,
    jabatanKepalaId: null,
  });
}

function repo(
  jabatan: { id: string; aktif: boolean; pimpinanUnit: boolean } | null,
  nnk: () => UnitKerja = unit
): IUnitKerjaRepository & { diperbarui: unknown[] } {
  const diperbarui: unknown[] = [];
  return {
    diperbarui,
    async findById(id) {
      if (id === "nnk") return nnk();
      if (id === "kaltara") {
        return UnitKerja.reconstitute({
          ...unit().toJSON(),
          id: "kaltara",
          code: "6500",
          name: "BPS Provinsi Kalimantan Utara",
          level: 1,
          parentId: null,
          kodeBps: "6500",
          kodeOrg: "92000",
          jenisSatker: "PROVINSI",
        });
      }
      return null;
    },
    async findByCode() { return null; },
    async findAll() { return { data: [], total: 0 }; },
    async create() { throw new Error("tidak dipakai"); },
    async update(_id, dto) { diperbarui.push(dto); return unit(); },
    async delete() {},
    async findActiveDependents() { return { hasChildUnit: false, hasPegawai: false }; },
    async findJabatanUntukKepalaUnit() { return jabatan; },
  };
}

describe("UpdateUnitKerja — jabatan kepala", () => {
  it("menerima jabatan aktif berflag pimpinan unit", async () => {
    const r = repo({ id: "jab-kasubbag", aktif: true, pimpinanUnit: true });
    const hasil = await new UpdateUnitKerja(r).execute("nnk", { jabatanKepalaId: "jab-kasubbag" });
    assert.equal(hasil.ok, true);
    assert.deepEqual(r.diperbarui, [{ jabatanKepalaId: "jab-kasubbag" }]);
  });

  it("menolak jabatan yang bukan pimpinan unit", async () => {
    const r = repo({ id: "jab-statistisi", aktif: true, pimpinanUnit: false });
    const hasil = await new UpdateUnitKerja(r).execute("nnk", { jabatanKepalaId: "jab-statistisi" });
    assert.equal(hasil.ok, false);
    if (!hasil.ok) assert.ok(hasil.error instanceof ValidationError);
    assert.equal(r.diperbarui.length, 0);
  });

  it("menolak jabatan nonaktif", async () => {
    const r = repo({ id: "jab-lama", aktif: false, pimpinanUnit: true });
    const hasil = await new UpdateUnitKerja(r).execute("nnk", { jabatanKepalaId: "jab-lama" });
    assert.equal(hasil.ok, false);
  });

  it("menolak jabatan yang tidak ada", async () => {
    const hasil = await new UpdateUnitKerja(repo(null)).execute("nnk", { jabatanKepalaId: "hantu" });
    assert.equal(hasil.ok, false);
  });

  it("menolak mengosongkan jabatan kepala satker", async () => {
    const r = repo(null);
    const hasil = await new UpdateUnitKerja(r).execute("nnk", {
      jabatanKepalaId: null,
    } as never);
    assert.equal(hasil.ok, false);
    if (!hasil.ok) assert.ok(hasil.error instanceof ValidationError);
  });
});

// Panel Unit Kerja ada justru untuk mengisi Wilayah dan Jabatan kepala. Guard
// kelengkapan metadata sempat diperiksa pada keadaan LAMA, sehingga baris yang
// belum terisi tidak akan pernah bisa diisi lewat layar — hanya lewat seed.
describe("UpdateUnitKerja — mengisi metadata yang masih kosong", () => {
  it("menerima pengisian wilayah dan jabatan kepala pada baris yang belum lengkap", async () => {
    const r = repo({ id: "jab-kabkot", aktif: true, pimpinanUnit: true }, unitBelumLengkap);
    const hasil = await new UpdateUnitKerja(r).execute("nnk", {
      wilayah: "Kab. Nunukan",
      jabatanKepalaId: "jab-kabkot",
    });

    assert.equal(hasil.ok, true);
    assert.deepEqual(r.diperbarui, [
      { wilayah: "Kab. Nunukan", jabatanKepalaId: "jab-kabkot" },
    ]);
  });

  it("tetap menolak bila hasil akhirnya masih belum lengkap", async () => {
    const r = repo({ id: "jab-kabkot", aktif: true, pimpinanUnit: true }, unitBelumLengkap);
    const hasil = await new UpdateUnitKerja(r).execute("nnk", {
      wilayah: "Kab. Nunukan",
    });

    assert.equal(hasil.ok, false);
    assert.ok(hasil.ok === false && hasil.error instanceof ValidationError);
    assert.equal(r.diperbarui.length, 0);
  });
});
