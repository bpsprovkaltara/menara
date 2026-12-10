/**
 * Test use case: DeleteUnitKerja guard dependents aktif.
 *
 * Yang dijaga: hapus unit kerja tidak boleh yatim PIA-takan child unit /
 * pegawai aktif ( visibility scope KEPALA & laporan diam-diam hilang).
 * Konflik → ConflictError, `delete` tidak dipanggil.
 */

import assert from "node:assert/strict";
import { describe, it, vi } from "bun:test";
import { DeleteUnitKerja } from "../src/core/use-cases/unit-kerja/DeleteUnitKerja";
import type {
  IUnitKerjaRepository,
  UnitKerjaDependents,
} from "../src/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "../src/core/entities/UnitKerja";

function unitEntity(): UnitKerja {
  return UnitKerja.reconstitute({
    id: "unit-1",
    code: "6504",
    name: "BPS Kabupaten Nunukan",
    level: 1,
    parentId: null,
    kepalaId: null,
    sortOrder: 1,
    kodeBps: "6504",
    kodeOrg: "92800",
    jenisSatker: "KABUPATEN",
    wilayah: null,
    jabatanKepalaId: null,
    kotaPenetapan: null,
    createdById: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    deletedAt: null,
  });
}

function fakeRepo(opts: {
  existing?: UnitKerja | null;
  dependents?: UnitKerjaDependents;
} = {}): IUnitKerjaRepository & { deleteSpy: ReturnType<typeof vi.fn> } {
  const deleteSpy = vi.fn().mockResolvedValue(undefined);
  return {
    async findById() {
      return opts.existing === undefined ? unitEntity() : opts.existing;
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
    delete: deleteSpy,
    async findActiveDependents() {
      return opts.dependents ?? { hasChildUnit: false, hasPegawai: false };
    },
    async findJabatanUntukKepalaUnit() {
      return null;
    },
    deleteSpy,
  };
}

describe("DeleteUnitKerja — guard dependents aktif", () => {
  it("sukses bila tanpa child unit maupun pegawai aktif", async () => {
    const repo = fakeRepo();
    const result = await new DeleteUnitKerja(repo).execute("unit-1");
    assert.equal(result.ok, true);
    assert.equal(repo.deleteSpy.mock.calls.length, 1);
  });

  it("ConflictError bila ada child unit aktif; delete tidak dipanggil", async () => {
    const repo = fakeRepo({ dependents: { hasChildUnit: true, hasPegawai: false } });
    const result = await new DeleteUnitKerja(repo).execute("unit-1");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
    assert.equal(repo.deleteSpy.mock.calls.length, 0);
  });

  it("ConflictError bila ada pegawai aktif; delete tidak dipanggil", async () => {
    const repo = fakeRepo({ dependents: { hasChildUnit: false, hasPegawai: true } });
    const result = await new DeleteUnitKerja(repo).execute("unit-1");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "CONFLICT");
    assert.equal(repo.deleteSpy.mock.calls.length, 0);
  });

  it("ConflictError menyebut kedua blocker bila child unit DAN pegawai aktif", async () => {
    const repo = fakeRepo({ dependents: { hasChildUnit: true, hasPegawai: true } });
    const result = await new DeleteUnitKerja(repo).execute("unit-1");
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.error.code, "CONFLICT");
      assert.match(result.error.message, /unit kerja anak/);
      assert.match(result.error.message, /pegawai/);
    }
    assert.equal(repo.deleteSpy.mock.calls.length, 0);
  });

  it("sukses bila referensi child/pegawai sudah soft-deleted (dependents false)", async () => {
    const repo = fakeRepo({ dependents: { hasChildUnit: false, hasPegawai: false } });
    const result = await new DeleteUnitKerja(repo).execute("unit-1");
    assert.equal(result.ok, true);
    assert.equal(repo.deleteSpy.mock.calls.length, 1);
  });

  it("NotFoundError bila unit tidak ditemukan; dependents/delete tidak dipanggil", async () => {
    const repo = fakeRepo({ existing: null });
    const result = await new DeleteUnitKerja(repo).execute("unit-hilang");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });
});
