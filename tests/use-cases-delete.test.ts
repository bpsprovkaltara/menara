import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { DeletePenilaianMutasi } from "../src/core/use-cases/mutasi/DeletePenilaianMutasi";
import { DeleteAkBulanan } from "../src/core/use-cases/ak-bulanan/DeleteAkBulanan";
import { DeletePenilaianTugasBelajar } from "../src/core/use-cases/tugas-belajar/DeletePenilaianTugasBelajar";
import type { IPenilaianMutasiRepository } from "../src/core/repositories/IPenilaianMutasiRepository";
import type { IAkBulananRepository } from "../src/core/repositories/IAkBulananRepository";
import type { IPenilaianTugasBelajarRepository } from "../src/core/repositories/IPenilaianTugasBelajarRepository";

/**
 * Repo palsu untuk use-case Delete. Hanya `findById` + `delete` yang dipakai;
 * sisanya stub. `exists` mengatur apakah `findById` mengembalikan entity.
 */
function deletableRepo<R>(exists: boolean, deleted: string[]): R {
  return {
    async findById(id: string) {
      return exists ? ({ id } as unknown) : null;
    },
    async findAll() {
      return { data: [], total: 0 };
    },
    async upsert() {
      throw new Error("upsert tidak dipakai pada test delete");
    },
    async delete(id: string) {
      deleted.push(id);
    },
  } as unknown as R;
}

describe("Delete use-cases", () => {
  it("DeletePenilaianMutasi menghapus saat resource ada", async () => {
    const deleted: string[] = [];
    const repo = deletableRepo<IPenilaianMutasiRepository>(true, deleted);
    const result = await new DeletePenilaianMutasi(repo).execute("m1");
    assert.equal(result.ok, true);
    assert.deepEqual(deleted, ["m1"]);
  });

  it("DeletePenilaianMutasi mengembalikan NotFound saat resource tidak ada", async () => {
    const deleted: string[] = [];
    const repo = deletableRepo<IPenilaianMutasiRepository>(false, deleted);
    const result = await new DeletePenilaianMutasi(repo).execute("m1");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
    assert.deepEqual(deleted, []);
  });

  it("DeleteAkBulanan menghapus saat resource ada", async () => {
    const deleted: string[] = [];
    const repo = deletableRepo<IAkBulananRepository>(true, deleted);
    // A4: prisma stub — delete + audit terjadi di dalam $transaction
    const fakePrisma = {
      $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          akBulanan: { delete: async (a: { where: { id: string } }) => { deleted.push(a.where.id); } },
          auditLog: { create: async () => ({}) },
        }),
    };
    const result = await new DeleteAkBulanan(repo, fakePrisma as unknown as import("../src/generated/prisma/client").PrismaClient).execute("s1");
    assert.equal(result.ok, true);
    assert.deepEqual(deleted, ["s1"]);
  });

  it("DeleteAkBulanan mengembalikan NotFound saat resource tidak ada", async () => {
    const deleted: string[] = [];
    const repo = deletableRepo<IAkBulananRepository>(false, deleted);
    const result = await new DeleteAkBulanan(repo, {} as unknown as import("../src/generated/prisma/client").PrismaClient).execute("s1");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
    assert.deepEqual(deleted, []);
  });

  it("DeletePenilaianTugasBelajar menghapus saat resource ada", async () => {
    const deleted: string[] = [];
    const repo = deletableRepo<IPenilaianTugasBelajarRepository>(true, deleted);
    const result = await new DeletePenilaianTugasBelajar(repo).execute("t1");
    assert.equal(result.ok, true);
    assert.deepEqual(deleted, ["t1"]);
  });

  it("DeletePenilaianTugasBelajar mengembalikan NotFound saat resource tidak ada", async () => {
    const deleted: string[] = [];
    const repo = deletableRepo<IPenilaianTugasBelajarRepository>(false, deleted);
    const result = await new DeletePenilaianTugasBelajar(repo).execute("t1");
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
    assert.deepEqual(deleted, []);
  });
});
