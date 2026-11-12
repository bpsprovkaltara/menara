import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import type { PrismaClient } from "../src/generated/prisma/client";
import type { PakDatabaseImportPlan } from "../src/infrastructure/pak/import-pak-database";
import { applyPakDatabaseImport } from "../src/infrastructure/pak/import-pak-database";

function fixturePlan(existingBatch: { id: string; status: string } | null = null): PakDatabaseImportPlan {
  const record = {
    sourceRow: 2,
    nip: "111111111111111111",
    nipBps: null,
    nama: "Pegawai Uji",
    jabatan: "Statistisi Ahli Pertama",
    jenjang: "Ahli Pertama",
    golonganKode: "III/a",
    nilaiPakTerbaru: 96.5,
    proyeksi2026: null,
  };
  return {
    fileSha256: "a".repeat(64),
    existingBatch,
    recordsByNip: new Map([[record.nip, record]]),
    core: {
      penetapanPakCreates: [
        {
          id: "pak-1",
          pegawaiId: "pegawai-1",
          golonganId: "gol-current",
          tanggalPak: new Date("2025-12-31T00:00:00.000Z"),
          nilaiPakLama: 96.5,
          nilaiAkIntegrasi: 0,
          bahanDinilai: "Impor workbook",
        },
      ],
      conflicts: [],
      rejected: [],
      stats: { sourceRows: 1, creates: 1, unchanged: 0, conflicts: 0, rejected: 0 },
    },
    parsed: {
      source: {
        workbook: "Proyeksi PAK.xlsx",
        sheet: "Daftar Pegawai (New)",
        anchorYear: 2025,
        projectionSheet: "PAK 2026",
        projectionYear: 2026,
      },
      anchors: [
        { sourceRow: 2, nip: record.nip, nama: record.nama, golonganKode: "III/a", nilaiPakTerbaru: 96.5 },
      ],
      references: {
        bulan: Array.from({ length: 12 }, (_, index) => ({ sourceRow: index + 2, indeks: index + 1, nama: `Bulan ${index + 1}` })),
        jafung: [{ sourceRow: 3, nama: "Ahli Pertama", koefisienTahunan: 12.5 }],
        nilaiSkp: [{ sourceRow: 3, nama: "Baik", nilaiSkp: 100, pengali: 1 }],
        akFungsional: [{ sourceRow: 4, kategori: "Keahlian", jenjang: "Ahli Pertama", golongan: "III/a", gabungan: "Ahli Pertama III/a", batasBawah: 100, batasAtas: 150, nilaiDasar: 100, nilaiBatasBaru: 50 }],
      },
      records: [record],
      issues: [],
      stats: { employeeRows: 1, validAnchors: 1, rejectedAnchors: 0, pak2026Rows: 0, uniquePak2026Names: 0 },
    },
  };
}

describe("applyPakDatabaseImport", () => {
  it("writes references, canonical anchor, audit, and batch in one transaction only", async () => {
    const calls = { transactions: 0, batch: [] as string[], anchor: null as Record<string, unknown> | null, audits: 0 };
    const tx = {
      pakImportBatch: {
        upsert: async () => calls.batch.push("PENDING"),
        update: async () => calls.batch.push("APPLIED"),
      },
      jenjangJabatan: {
        upsert: async () => undefined,
        findMany: async () => [{ id: "jenjang-1", nama: "Ahli Pertama", koefisienTahunan: 12.5 }],
      },
      golongan: {
        findMany: async () => [{ id: "gol-workbook", kode: "III/a" }],
      },
      predikatSkp: { upsert: async () => undefined },
      akFungsional: {
        upsert: async () => undefined,
        findMany: async () => [{ id: "akf-1", gabungan: "Ahli Pertama III/a", nilaiBatasBaru: 50 }],
      },
      pegawai: {
        findMany: async () => [{ id: "pegawai-1", nip: "111111111111111111", namaLengkap: "Pegawai Uji" }],
      },
      penetapanPak: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          calls.anchor = data;
        },
      },
      auditLog: { create: async () => { calls.audits += 1; } },
    };
    const prisma = {
      $transaction: async (run: (client: typeof tx) => Promise<void>) => {
        calls.transactions += 1;
        await run(tx);
      },
    } as unknown as PrismaClient;

    const result = await applyPakDatabaseImport(prisma, fixturePlan());

    assert.equal(result.imported, 1);
    assert.equal(calls.transactions, 1);
    assert.deepEqual(calls.batch, ["PENDING", "APPLIED"]);
    assert.equal(calls.anchor?.golonganId, "gol-workbook");
    assert.equal(calls.anchor?.nilaiAkKumulatif, 96.5);
    assert.equal(calls.anchor?.targetAkSnapshot, 50);
    assert.equal(calls.anchor?.basisAk, "KONVERSI");
    assert.equal(calls.anchor?.sumberData, "EXCEL_IMPORT");
    assert.equal(calls.audits, 1);
    assert.equal("akBulanan" in tx, false);
  });

  it("returns a no-op before opening a transaction for an applied file hash", async () => {
    let transactionCalls = 0;
    const prisma = {
      $transaction: async () => { transactionCalls += 1; },
    } as unknown as PrismaClient;

    const result = await applyPakDatabaseImport(
      prisma,
      fixturePlan({ id: "batch-existing", status: "APPLIED" })
    );

    assert.equal(result.alreadyApplied, true);
    assert.equal(result.imported, 0);
    assert.equal(transactionCalls, 0);
  });

  it("blocks an applied batch when canonical provenance has drifted", async () => {
    let transactionCalls = 0;
    const prisma = {
      $transaction: async () => { transactionCalls += 1; },
    } as unknown as PrismaClient;
    const plan = fixturePlan({ id: "batch-existing", status: "APPLIED" });
    plan.core.conflicts.push({
      code: "IMPORTED_PAK_DRIFT",
      nip: "111111111111111111",
      sourceRow: 2,
      message: "drift",
    });

    await assert.rejects(
      applyPakDatabaseImport(prisma, plan),
      /drift kanonis/
    );
    assert.equal(transactionCalls, 0);
  });
});
