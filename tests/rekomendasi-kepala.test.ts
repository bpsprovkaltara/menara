/**
 * Unit test: security boundary pada Upsert/DeleteRekomendasiKepala — KEPALA
 * hanya boleh merekomendasikan/menghapus rekomendasi pegawai di subtree yang
 * dipimpinnya, dan hanya baris yang ia berikan sendiri (satu baris per
 * pengusul, bukan satu baris per pegawai). ListRekomendasiKepala mengagregasi
 * baris per pegawai menjadi status jalur kepala.
 */

import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { UpsertRekomendasiKepala } from "../src/core/use-cases/rekomendasi/UpsertRekomendasiKepala";
import { DeleteRekomendasiKepala } from "../src/core/use-cases/rekomendasi/DeleteRekomendasiKepala";
import { ListRekomendasiKepala } from "../src/core/use-cases/rekomendasi/ListRekomendasiKepala";
import type { IRekomendasiKepalaRepository } from "../src/core/repositories/IRekomendasiKepalaRepository";
import type { IRekomendasiKepalaStore } from "../src/core/repositories/IRekomendasiKepalaStore";
import { RekomendasiKepala } from "../src/core/entities/RekomendasiKepala";
import { ModulPoin } from "../src/generated/prisma/enums";

function fakeRepo(existing: RekomendasiKepala | null): IRekomendasiKepalaRepository {
  return {
    async findById() {
      return existing;
    },
    async findOne() {
      return null;
    },
    async findAll() {
      return [];
    },
    async delete() {},
  };
}

function fakeStore(opts: {
  pegawaiUnitKerjaId: string | null;
  upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }>;
}): IRekomendasiKepalaStore {
  return {
    async findUnitKerjaPegawaiAktif() {
      return opts.pegawaiUnitKerjaId === null
        ? null
        : { unitKerjaId: opts.pegawaiUnitKerjaId };
    },
    async findUnitKerjaPegawai() {
      return opts.pegawaiUnitKerjaId === null
        ? null
        : { unitKerjaId: opts.pegawaiUnitKerjaId };
    },
    async upsertDenganAudit(data) {
      opts.upserted.push({
        pegawaiId: data.pegawaiId,
        periode: data.periode,
        modul: data.modul,
        pengusulId: data.pengusulId,
      });
    },
    async deleteDenganAudit() {},
  };
}

const baseInput = {
  pegawaiId: "peg-1",
  periode: "2026-2",
  modul: ModulPoin.MUTASI,
  pengusulId: "kepala-1",
  catatan: null,
};

describe("UpsertRekomendasiKepala", () => {
  it("tolak: pegawai target di luar subtree KEPALA", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
    const store = fakeStore({ pegawaiUnitKerjaId: "unit-lain", upserted });
    const useCase = new UpsertRekomendasiKepala(fakeRepo(null), store);

    const result = await useCase.execute({
      ...baseInput,
      allowedUnitIds: ["unit-a", "unit-b"],
    });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "AUTHORIZATION_ERROR");
    assert.deepEqual(upserted, []);
  });

  it("lolos: pegawai target di dalam subtree KEPALA", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
    const store = fakeStore({ pegawaiUnitKerjaId: "unit-a", upserted });
    const useCase = new UpsertRekomendasiKepala(fakeRepo(null), store);

    const result = await useCase.execute({
      ...baseInput,
      allowedUnitIds: ["unit-a", "unit-b"],
    });

    assert.equal(result.ok, true);
    assert.deepEqual(upserted, [
      { pegawaiId: "peg-1", periode: "2026-2", modul: ModulPoin.MUTASI, pengusulId: "kepala-1" },
    ]);
  });

  it("lolos: allowedUnitIds null (SUPER_ADMIN) tanpa batas", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
    const store = fakeStore({ pegawaiUnitKerjaId: "unit-manapun", upserted });
    const useCase = new UpsertRekomendasiKepala(fakeRepo(null), store);

    const result = await useCase.execute({ ...baseInput, allowedUnitIds: null });

    assert.equal(result.ok, true);
    assert.equal(upserted.length, 1);
  });

  it("tolak: pegawai tidak ditemukan", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
    const store = fakeStore({ pegawaiUnitKerjaId: null, upserted });
    const useCase = new UpsertRekomendasiKepala(fakeRepo(null), store);

    const result = await useCase.execute({ ...baseInput, allowedUnitIds: null });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("tolak: pegawai BPS Nunukan di luar scope satker aktor", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
    const store = fakeStore({
      pegawaiUnitKerjaId: "nnk",
      upserted,
    });
    const useCase = new UpsertRekomendasiKepala(fakeRepo(null), store);

    const result = await useCase.execute({
      ...baseInput,
      allowedUnitIds: ["trk"],
    });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "AUTHORIZATION_ERROR");
    assert.deepEqual(upserted, []);
  });

  it("upsert dari dua kepala berbeda menghasilkan dua baris terpisah, bukan satu baris ditimpa", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
    const calls: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
    const repo: IRekomendasiKepalaRepository = {
      async findById() {
        return null;
      },
      async findOne(pegawaiId, periode, modul, pengusulId) {
        // Setiap pengusul melihat "before"-nya sendiri — tidak pernah baris pengusul lain.
        calls.push({ pegawaiId, periode, modul, pengusulId });
        return null;
      },
      async findAll() {
        return [];
      },
      async delete() {},
    };
    const store = fakeStore({ pegawaiUnitKerjaId: "unit-a", upserted });
    const useCase = new UpsertRekomendasiKepala(repo, store);

    await useCase.execute({ ...baseInput, pengusulId: "kepala-a", allowedUnitIds: null });
    await useCase.execute({ ...baseInput, pengusulId: "kepala-b", allowedUnitIds: null });

    assert.equal(upserted.length, 2);
    assert.deepEqual(
      upserted.map((u) => u.pengusulId).sort(),
      ["kepala-a", "kepala-b"]
    );
    assert.deepEqual(
      calls.map((c) => c.pengusulId),
      ["kepala-a", "kepala-b"]
    );
  });
});

describe("DeleteRekomendasiKepala", () => {
  const existing = RekomendasiKepala.reconstitute({
    id: "rk-1",
    pegawaiId: "peg-1",
    periode: "2026-2",
    modul: ModulPoin.MUTASI,
    pengusulId: "kepala-1",
    catatan: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  it("tolak: rekomendasi milik pegawai di luar subtree KEPALA", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
    const store = fakeStore({ pegawaiUnitKerjaId: "unit-lain", upserted });
    const useCase = new DeleteRekomendasiKepala(fakeRepo(existing), store);

    const result = await useCase.execute({
      id: "rk-1",
      allowedUnitIds: ["unit-a"],
      pengusulId: null,
    });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "AUTHORIZATION_ERROR");
  });

  it("lolos: rekomendasi milik pegawai di dalam subtree KEPALA", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
    const store = fakeStore({ pegawaiUnitKerjaId: "unit-a", upserted });
    const useCase = new DeleteRekomendasiKepala(fakeRepo(existing), store);

    const result = await useCase.execute({
      id: "rk-1",
      allowedUnitIds: ["unit-a"],
      pengusulId: "kepala-1",
    });

    assert.equal(result.ok, true);
  });

  it("tolak: rekomendasi tidak ditemukan", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
    const store = fakeStore({ pegawaiUnitKerjaId: "unit-a", upserted });
    const useCase = new DeleteRekomendasiKepala(fakeRepo(null), store);

    const result = await useCase.execute({ id: "rk-missing", allowedUnitIds: null, pengusulId: null });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });

  it("tolak: rekomendasi milik pegawai BPS Nunukan di luar scope satker aktor", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
    const store = fakeStore({
      pegawaiUnitKerjaId: "nnk",
      upserted,
    });
    const useCase = new DeleteRekomendasiKepala(fakeRepo(existing), store);

    const result = await useCase.execute({
      id: "rk-1",
      allowedUnitIds: ["trk"],
      pengusulId: "kepala-1",
    });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "AUTHORIZATION_ERROR");
  });

  describe("kepemilikan pengusul (satu baris per kepala)", () => {
    it("tolak: KEPALA tidak dapat menghapus baris rekomendasi milik pengusul lain", async () => {
      const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
      const store = fakeStore({ pegawaiUnitKerjaId: "unit-a", upserted });
      const useCase = new DeleteRekomendasiKepala(fakeRepo(existing), store);

      const result = await useCase.execute({
        id: "rk-1",
        allowedUnitIds: ["unit-a"],
        pengusulId: "kepala-lain",
      });

      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.error.code, "AUTHORIZATION_ERROR");
    });

    it("lolos: SUPER_ADMIN (pengusulId null) dapat menghapus baris siapa pun dalam scope", async () => {
      const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin; pengusulId: string }> = [];
      const store = fakeStore({ pegawaiUnitKerjaId: "unit-a", upserted });
      const useCase = new DeleteRekomendasiKepala(fakeRepo(existing), store);

      const result = await useCase.execute({
        id: "rk-1",
        allowedUnitIds: null,
        pengusulId: null,
      });

      assert.equal(result.ok, true);
    });
  });
});

describe("ListRekomendasiKepala", () => {
  const units = [
    { id: "prov", parentId: null, kepalaId: "k-prov" },
    { id: "nnk", parentId: "prov", kepalaId: "k-nnk" },
  ];

  function makeRow(pengusulId: string): RekomendasiKepala {
    return RekomendasiKepala.reconstitute({
      id: `rk-${pengusulId}`,
      pegawaiId: "peg-1",
      periode: "2026-2",
      modul: ModulPoin.MUTASI,
      pengusulId,
      catatan: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  it("MENUNGGU setelah satu kepala memberi, lalu BERLAKU setelah kepala kedua di jalur memberi", async () => {
    let rows: RekomendasiKepala[] = [makeRow("k-nnk")];
    const repo: IRekomendasiKepalaRepository = {
      async findById() {
        return null;
      },
      async findOne() {
        return null;
      },
      async findAll() {
        return rows;
      },
      async delete() {},
    };
    const useCase = new ListRekomendasiKepala(
      repo,
      async () => units,
      async () => new Map([["peg-1", { unitKerjaId: "nnk" }]])
    );

    const first = await useCase.execute({});
    assert.equal(first.ok, true);
    if (first.ok) {
      assert.equal(first.value.length, 1);
      assert.equal(first.value[0].pegawaiId, "peg-1");
      assert.equal(first.value[0].status.status, "MENUNGGU");
      assert.equal(first.value[0].pemberi.length, 1);
    }

    rows = [makeRow("k-nnk"), makeRow("k-prov")];
    const second = await useCase.execute({});
    assert.equal(second.ok, true);
    if (second.ok) {
      assert.deepEqual(second.value[0].status, { status: "BERLAKU" });
      assert.equal(second.value[0].pemberi.length, 2);
    }
  });

  it("tanpa baris rekomendasi sama sekali → daftar kosong tanpa memanggil loader", async () => {
    let loaderCalled = false;
    const repo: IRekomendasiKepalaRepository = {
      async findById() {
        return null;
      },
      async findOne() {
        return null;
      },
      async findAll() {
        return [];
      },
      async delete() {},
    };
    const useCase = new ListRekomendasiKepala(
      repo,
      async () => {
        loaderCalled = true;
        return units;
      },
      async () => new Map()
    );

    const result = await useCase.execute({});
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.value, []);
    assert.equal(loaderCalled, false);
  });
});
