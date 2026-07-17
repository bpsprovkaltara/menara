/**
 * Unit test: security boundary pada Upsert/DeleteRekomendasiKepala — KEPALA
 * hanya boleh merekomendasikan/menghapus rekomendasi pegawai di subtree yang
 * dipimpinnya. `allowedUnitIds: null` (SUPER_ADMIN) tidak dibatasi.
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { UpsertRekomendasiKepala } from "../src/core/use-cases/rekomendasi/UpsertRekomendasiKepala";
import { DeleteRekomendasiKepala } from "../src/core/use-cases/rekomendasi/DeleteRekomendasiKepala";
import type { IRekomendasiKepalaRepository } from "../src/core/repositories/IRekomendasiKepalaRepository";
import { RekomendasiKepala } from "../src/core/entities/RekomendasiKepala";
import { ModulPoin, type PrismaClient } from "../src/generated/prisma/client";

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

function fakePrisma(opts: {
  pegawaiUnitKerjaId: string | null;
  upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin }>;
}): PrismaClient {
  return {
    pegawai: {
      findFirst: async () =>
        opts.pegawaiUnitKerjaId === null
          ? null
          : { unitKerjaId: opts.pegawaiUnitKerjaId },
      findUnique: async () =>
        opts.pegawaiUnitKerjaId === null
          ? null
          : { unitKerjaId: opts.pegawaiUnitKerjaId },
    },
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        rekomendasiKepala: {
          upsert: async (args: {
            create: { id: string; pegawaiId: string; periode: string; modul: ModulPoin; catatan: string | null };
          }) => {
            opts.upserted.push({
              pegawaiId: args.create.pegawaiId,
              periode: args.create.periode,
              modul: args.create.modul,
            });
            return {
              id: args.create.id,
              pegawaiId: args.create.pegawaiId,
              periode: args.create.periode,
              modul: args.create.modul,
              catatan: args.create.catatan,
            };
          },
          delete: async () => {},
        },
        auditLog: { create: async () => ({}) },
      }),
  } as unknown as PrismaClient;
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
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin }> = [];
    const prisma = fakePrisma({ pegawaiUnitKerjaId: "unit-lain", upserted });
    const useCase = new UpsertRekomendasiKepala(prisma, fakeRepo(null));

    const result = await useCase.execute({
      ...baseInput,
      allowedUnitIds: ["unit-a", "unit-b"],
    });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "AUTHORIZATION_ERROR");
    assert.deepEqual(upserted, []);
  });

  it("lolos: pegawai target di dalam subtree KEPALA", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin }> = [];
    const prisma = fakePrisma({ pegawaiUnitKerjaId: "unit-a", upserted });
    const useCase = new UpsertRekomendasiKepala(prisma, fakeRepo(null));

    const result = await useCase.execute({
      ...baseInput,
      allowedUnitIds: ["unit-a", "unit-b"],
    });

    assert.equal(result.ok, true);
    assert.deepEqual(upserted, [{ pegawaiId: "peg-1", periode: "2026-2", modul: ModulPoin.MUTASI }]);
  });

  it("lolos: allowedUnitIds null (SUPER_ADMIN) tanpa batas", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin }> = [];
    const prisma = fakePrisma({ pegawaiUnitKerjaId: "unit-manapun", upserted });
    const useCase = new UpsertRekomendasiKepala(prisma, fakeRepo(null));

    const result = await useCase.execute({ ...baseInput, allowedUnitIds: null });

    assert.equal(result.ok, true);
    assert.equal(upserted.length, 1);
  });

  it("tolak: pegawai tidak ditemukan", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin }> = [];
    const prisma = fakePrisma({ pegawaiUnitKerjaId: null, upserted });
    const useCase = new UpsertRekomendasiKepala(prisma, fakeRepo(null));

    const result = await useCase.execute({ ...baseInput, allowedUnitIds: null });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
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
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin }> = [];
    const prisma = fakePrisma({ pegawaiUnitKerjaId: "unit-lain", upserted });
    const useCase = new DeleteRekomendasiKepala(fakeRepo(existing), prisma);

    const result = await useCase.execute({
      id: "rk-1",
      allowedUnitIds: ["unit-a"],
    });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "AUTHORIZATION_ERROR");
  });

  it("lolos: rekomendasi milik pegawai di dalam subtree KEPALA", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin }> = [];
    const prisma = fakePrisma({ pegawaiUnitKerjaId: "unit-a", upserted });
    const useCase = new DeleteRekomendasiKepala(fakeRepo(existing), prisma);

    const result = await useCase.execute({
      id: "rk-1",
      allowedUnitIds: ["unit-a"],
    });

    assert.equal(result.ok, true);
  });

  it("tolak: rekomendasi tidak ditemukan", async () => {
    const upserted: Array<{ pegawaiId: string; periode: string; modul: ModulPoin }> = [];
    const prisma = fakePrisma({ pegawaiUnitKerjaId: "unit-a", upserted });
    const useCase = new DeleteRekomendasiKepala(fakeRepo(null), prisma);

    const result = await useCase.execute({ id: "rk-missing", allowedUnitIds: null });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "NOT_FOUND");
  });
});
