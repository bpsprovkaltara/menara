import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { PrismaClient } from "../src/generated/prisma/client";
import { hitungAkUsulan } from "../src/core/use-cases/usulan-kp/hitung-ak-usulan";

describe("PAK anchor period boundaries", () => {
  it("adds only monthly AK strictly after a current-year anchor", async () => {
    const currentYear = new Date().getFullYear();
    const captured: Array<Record<string, unknown>> = [];
    const prisma = {
      penetapanPak: {
        findFirst: async () => ({
          nilaiPakLama: 100,
          nilaiAkIntegrasi: 0,
          nilaiAkKumulatif: 100,
          targetAkSnapshot: 110,
          periodeAkhir: new Date(Date.UTC(currentYear, 2, 31)),
        }),
      },
      akBulanan: {
        findMany: async (args: { where: Record<string, unknown> }) => {
          captured.push(args.where);
          return [{ akFinal: 5 }];
        },
      },
      golongan: {
        findUnique: async () => ({ id: "gol-1", kode: "III/a", batasAtas: 150 }),
      },
    } as unknown as PrismaClient;

    const result = await hitungAkUsulan(prisma, "pegawai-1", "gol-1");

    assert.equal(result.akSaatUsul, 105);
    assert.equal(result.statusAk, false);
    assert.deepEqual(captured[0].bulan, { gte: 4 });
  });
});
