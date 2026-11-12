/**
 * Unit test: use case CRUD katalog JabatanPenugasan (Task 4).
 *
 * Fake in-memory mengikuti pola `tests/tim-kerja-crud.test.ts` (fungsi).
 * Invariant: kode immutable lewat kontrak input update; delete ditolak
 * bila `countSlotAktif > 0`; duplikat kode → ConflictError.
 */

import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { ListJabatanPenugasan } from "../src/core/use-cases/tim-kerja/ListJabatanPenugasan";
import { CreateJabatanPenugasan } from "../src/core/use-cases/tim-kerja/CreateJabatanPenugasan";
import { UpdateJabatanPenugasan } from "../src/core/use-cases/tim-kerja/UpdateJabatanPenugasan";
import { DeleteJabatanPenugasan } from "../src/core/use-cases/tim-kerja/DeleteJabatanPenugasan";
import type { IJabatanPenugasanRepository } from "../src/core/repositories/IJabatanPenugasanRepository";
import { JabatanPenugasan } from "../src/core/entities/JabatanPenugasan";
import { ConflictError, NotFoundError } from "../src/core/errors/domain-error";

const NOW = new Date("2026-08-24T00:00:00.000Z");

function jabatanEntity(
  overrides: Partial<Parameters<typeof JabatanPenugasan.reconstitute>[0]> = {},
) {
  return JabatanPenugasan.reconstitute({
    id: "jp-ketua",
    kode: "KETUA",
    nama: "Ketua Tim",
    deskripsi: null,
    sortOrder: 100,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  });
}

function buatFakes(opts: { slotAktif?: Record<string, number> } = {}) {
  const store = new Map<string, JabatanPenugasan>();
  const slotAktif = new Map<string, number>(Object.entries(opts.slotAktif ?? {}));
  let seq = 0;

  const repo: IJabatanPenugasanRepository = {
    async findById(id) {
      const row = store.get(id);
      return row && row.deletedAt === null ? row : null;
    },
    async findByKode(kode) {
      return (
        [...store.values()].find((j) => j.kode === kode && j.deletedAt === null) ?? null
      );
    },
    async list(filter = {}) {
      let rows = [...store.values()].filter((j) => j.deletedAt === null);
      if (filter.search) {
        const q = filter.search.toLowerCase();
        rows = rows.filter(
          (j) => j.kode.toLowerCase().includes(q) || j.nama.toLowerCase().includes(q),
        );
      }
      return rows.sort((a, b) => a.sortOrder - b.sortOrder || a.kode.localeCompare(b.kode));
    },
    async create(dto) {
      const entity = JabatanPenugasan.reconstitute({
        id: `jp-baru-${++seq}`,
        kode: dto.kode,
        nama: dto.nama,
        deskripsi: dto.deskripsi ?? null,
        sortOrder: dto.sortOrder ?? 65535,
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
      });
      store.set(entity.id, entity);
      return entity;
    },
    async update(id, dto) {
      const existing = store.get(id);
      if (!existing) throw new Error(`jabatan penugasan ${id} tidak ada`);
      const next = JabatanPenugasan.reconstitute({
        ...existing.toJSON(),
        ...dto,
        kode: existing.kode,
        updatedAt: NOW,
      });
      store.set(id, next);
      return next;
    },
    async softDelete(id) {
      const existing = store.get(id);
      if (!existing) throw new Error(`jabatan penugasan ${id} tidak ada`);
      store.set(
        id,
        JabatanPenugasan.reconstitute({ ...existing.toJSON(), deletedAt: NOW }),
      );
    },
    async countSlotAktif(jabatanPenugasanId) {
      return slotAktif.get(jabatanPenugasanId) ?? 0;
    },
  };

  return { repo, store, slotAktif };
}

describe("CreateJabatanPenugasan", () => {
  it("create duplikat kode → ConflictError", async () => {
    const f = buatFakes();
    f.store.set("jp-ketua", jabatanEntity());

    const hasil = await new CreateJabatanPenugasan(f.repo).execute({
      kode: "KETUA",
      nama: "Ketua Tim Lain",
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.equal(f.store.size, 1);
  });

  it("create sukses", async () => {
    const f = buatFakes();

    const hasil = await new CreateJabatanPenugasan(f.repo).execute({
      kode: "ANGGOTA",
      nama: "Anggota Tim",
      sortOrder: 200,
    });

    assert.equal(hasil.ok, true);
    assert.ok(hasil.ok && hasil.value.kode === "ANGGOTA");
    assert.equal(f.store.size, 1);
  });
});

describe("UpdateJabatanPenugasan", () => {
  it("update tidak menerima kode (immutability lewat kontrak input)", async () => {
    const f = buatFakes();
    f.store.set("jp-ketua", jabatanEntity());

    const hasil = await new UpdateJabatanPenugasan(f.repo).execute({
      id: "jp-ketua",
      nama: "Ketua Tim (revisi)",
    });

    assert.equal(hasil.ok, true);
    assert.ok(hasil.ok && hasil.value.kode === "KETUA");
    assert.ok(hasil.ok && hasil.value.nama === "Ketua Tim (revisi)");
  });

  it("id tidak ada → NotFoundError", async () => {
    const f = buatFakes();

    const hasil = await new UpdateJabatanPenugasan(f.repo).execute({
      id: "jp-xyz",
      nama: "Nama Baru",
    });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });
});

describe("DeleteJabatanPenugasan", () => {
  it("delete ditolak bila masih ada slot tim aktif", async () => {
    const f = buatFakes({ slotAktif: { "jp-ketua": 1 } });
    f.store.set("jp-ketua", jabatanEntity());

    const hasil = await new DeleteJabatanPenugasan(f.repo).execute({ id: "jp-ketua" });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof ConflictError);
    assert.equal(
      !hasil.ok && hasil.error.message,
      "Jabatan penugasan masih dipakai slot tim",
    );
    assert.equal(f.store.get("jp-ketua")?.deletedAt, null);
  });

  it("delete sukses bila tidak dipakai", async () => {
    const f = buatFakes({ slotAktif: { "jp-ketua": 0 } });
    f.store.set("jp-ketua", jabatanEntity());

    const hasil = await new DeleteJabatanPenugasan(f.repo).execute({ id: "jp-ketua" });

    assert.equal(hasil.ok, true);
    assert.ok(f.store.get("jp-ketua")?.deletedAt !== null);
  });

  it("id tidak ada → NotFoundError", async () => {
    const f = buatFakes();

    const hasil = await new DeleteJabatanPenugasan(f.repo).execute({ id: "jp-xyz" });

    assert.equal(hasil.ok, false);
    assert.ok(!hasil.ok && hasil.error instanceof NotFoundError);
  });
});

describe("ListJabatanPenugasan", () => {
  it("list menghormati search", async () => {
    const f = buatFakes();
    f.store.set("jp-ketua", jabatanEntity());
    f.store.set(
      "jp-anggota",
      jabatanEntity({
        id: "jp-anggota",
        kode: "ANGGOTA",
        nama: "Anggota Tim",
        sortOrder: 200,
      }),
    );
    f.store.set(
      "jp-wakil",
      jabatanEntity({
        id: "jp-wakil",
        kode: "WAKIL",
        nama: "Wakil Ketua",
        sortOrder: 150,
      }),
    );

    const hasil = await new ListJabatanPenugasan(f.repo).execute({ search: "ketua" });

    assert.equal(hasil.ok, true);
    assert.ok(hasil.ok);
    assert.equal(hasil.value.length, 2);
    assert.deepEqual(
      hasil.value.map((j) => j.kode),
      ["KETUA", "WAKIL"],
    );
  });
});
