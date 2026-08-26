/**
 * Test use case: ListUsulan — pagination {data,total}.
 *
 * Default (tanpa page/limit) = page 1 limit 20 (bukan unbounded).
 * page/limit memotong slice dgn benar; total = jumlah seluruh baris
 * yang cocok filter (bukan ukuran halaman).
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { ListUsulan } from "../src/core/use-cases/usulan-kp/ListUsulan";
import type {
  IUsulanKenaikanPangkatRepository,
  UsulanKenaikanPangkatFilter,
} from "../src/core/repositories/IUsulanKenaikanPangkatRepository";
import { UsulanKenaikanPangkat } from "../src/core/entities/UsulanKenaikanPangkat";

function entity(id: string): UsulanKenaikanPangkat {
  return UsulanKenaikanPangkat.reconstitute({
    id,
    pegawaiId: `peg-${id}`,
    periodeId: null,
    golonganAwalId: null,
    golonganTujuanId: null,
    akSaatUsul: 0,
    statusAk: false,
    statusDokumen: "BELUM_LENGKAP",
    statusUjiKompetensi: "TIDAK_PERLU",
    statusUsulan: "DRAFT",
    pegawaiNipSnapshot: "nip",
    pegawaiNamaSnapshot: "Nama",
    golonganAwalKodeSnapshot: null,
    golonganTujuanKodeSnapshot: null,
    periodeNamaSnapshot: null,
    periodeTanggalEfektifSnapshot: null,
    akFormulaVersion: "v1",
    computedAt: new Date("2026-01-01"),
    catatanVerifikator: null,
    createdBy: null,
    updatedBy: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    golonganAwalKode: null,
    golonganTujuanKode: null,
    periodeNama: null,
    pegawaiNama: "Nama",
    pegawaiNip: "nip",
  });
}

function fakeRepo(all: UsulanKenaikanPangkat[]): IUsulanKenaikanPangkatRepository {
  return {
    async findById(id) {
      return all.find((u) => u.id === id) ?? null;
    },
    async findAll(filter: UsulanKenaikanPangkatFilter) {
      const { page = 1, limit = 20 } = filter;
      let filtered = all;
      if (filter.statusUsulan) {
        filtered = filtered.filter((u) => u.statusUsulan === filter.statusUsulan);
      }
      const total = filtered.length;
      const data = filtered.slice((page - 1) * limit, page * limit);
      return { data, total };
    },
    async countActive() {
      return 0;
    },
    async create() {
      throw new Error("tidak dipakai");
    },
    async update() {
      throw new Error("tidak dipakai");
    },
    async delete() {},
  };
}

describe("ListUsulan — pagination", () => {
  it("default page/limit = 20 baris pertama, total = seluruh", async () => {
    const all = Array.from({ length: 25 }, (_, i) => entity(`u-${i + 1}`));
    const result = await new ListUsulan(fakeRepo(all)).execute({});
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.total, 25);
      assert.equal(result.value.data.length, 20);
    }
  });

  it("page=2 limit=5 → slice benar + total tetap seluruh", async () => {
    const all = Array.from({ length: 12 }, (_, i) => entity(`u-${i + 1}`));
    const result = await new ListUsulan(fakeRepo(all)).execute({ page: 2, limit: 5 });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.total, 12);
      assert.equal(result.value.data.length, 5);
      assert.equal(result.value.data[0].id, "u-6");
    }
  });

  it("filter statusUsulan dipertahankan di total + slice", async () => {
    const drafts = Array.from({ length: 7 }, (_, i) => entity(`draft-${i + 1}`));
    const result = await new ListUsulan(fakeRepo(drafts)).execute({
      statusUsulan: "DRAFT",
      page: 1,
      limit: 3,
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.total, 7);
      assert.equal(result.value.data.length, 3);
    }
  });
});
