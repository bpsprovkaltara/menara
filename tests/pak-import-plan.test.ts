import assert from "node:assert/strict";
import { describe, it } from "bun:test";

import {
  buildPakImportPlan,
  stablePakImportUuid,
} from "../src/core/use-cases/pak-import/build-pak-import-plan";

const dataset = {
  source: {
    workbook: "Proyeksi PAK.xlsx",
    sheet: "Daftar Pegawai (New)",
    anchorYear: 2025,
  },
  anchors: [
    {
      sourceRow: 2,
      nip: "196508071986031003",
      nama: "Basran, SE",
      golonganKode: "IV/b",
      nilaiPakTerbaru: 264.213,
    },
  ],
};

const employee = {
  id: "pegawai-basran",
  nip: "196508071986031003",
  golonganId: "golongan-ivb",
  deletedAt: null,
};

describe("buildPakImportPlan", () => {
  it("builds one deterministic PAK anchor and never plans AkBulanan writes", () => {
    const plan = buildPakImportPlan(dataset, {
      employees: [employee],
      penetapanPak: [],
    });

    assert.deepEqual(plan.conflicts, []);
    assert.deepEqual(plan.rejected, []);
    assert.equal(plan.penetapanPakCreates.length, 1);
    assert.deepEqual(plan.penetapanPakCreates[0], {
      id: stablePakImportUuid(
        "penetapan-pak",
        "2025:196508071986031003"
      ),
      pegawaiId: "pegawai-basran",
      golonganId: "golongan-ivb",
      tanggalPak: new Date("2025-12-31T00:00:00.000Z"),
      nilaiPakLama: 264.213,
      nilaiAkIntegrasi: 0,
      bahanDinilai: "Impor Proyeksi PAK.xlsx — Nilai PAK 2025",
    });
    assert.equal("akBulananUpserts" in plan, false);
    assert.equal("akBulananCreates" in plan, false);
  });

  it("is a no-op when the same deterministic imported anchor already exists", () => {
    const first = buildPakImportPlan(dataset, {
      employees: [employee],
      penetapanPak: [],
    });
    const existing = first.penetapanPakCreates[0];

    const rerun = buildPakImportPlan(dataset, {
      employees: [employee],
      penetapanPak: [existing],
    });

    assert.deepEqual(rerun.penetapanPakCreates, []);
    assert.deepEqual(rerun.conflicts, []);
    assert.deepEqual(rerun.rejected, []);
    assert.equal(rerun.stats.unchanged, 1);
  });

  it("preserves a manual anchor for the same employee and date and reports a conflict", () => {
    const plan = buildPakImportPlan(dataset, {
      employees: [employee],
      penetapanPak: [
        {
          id: "manual-pak",
          pegawaiId: employee.id,
          golonganId: employee.golonganId,
          tanggalPak: new Date("2025-12-31T00:00:00.000Z"),
          nilaiPakLama: 250,
          nilaiAkIntegrasi: 5,
          bahanDinilai: "Input manual admin",
        },
      ],
    });

    assert.deepEqual(plan.penetapanPakCreates, []);
    assert.equal(plan.conflicts.length, 1);
    assert.equal(plan.conflicts[0].code, "MANUAL_PAK_CONFLICT");
    assert.equal(plan.conflicts[0].nip, employee.nip);
  });

  it("preserves a newer manual anchor and does not import an older workbook value", () => {
    const plan = buildPakImportPlan(dataset, {
      employees: [employee],
      penetapanPak: [
        {
          id: "manual-newer-pak",
          pegawaiId: employee.id,
          golonganId: employee.golonganId,
          tanggalPak: new Date("2026-03-31T00:00:00.000Z"),
          nilaiPakLama: 280,
          nilaiAkIntegrasi: 0,
          bahanDinilai: "PAK manual terbaru",
        },
      ],
    });

    assert.deepEqual(plan.penetapanPakCreates, []);
    assert.equal(plan.conflicts.length, 1);
    assert.equal(plan.conflicts[0].code, "MANUAL_PAK_CONFLICT");
  });
});
