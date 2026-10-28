import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "vitest";
import * as XLSX from "@e965/xlsx";

import { parsePakWorkbookFile } from "../src/infrastructure/pak/parse-pak-workbook";
import { seedDataPath } from "../prisma/seed-data-path";

// Workbook asli hanya ada lokal di prisma/seed-data/private/.
const real = seedDataPath("Proyeksi PAK.xlsx");
const realWorkbook = real.path;

type SyntheticOptions = {
  invalidAnchors?: boolean;
  omitAkFungsional?: boolean;
  duplicateEmployeeNames?: boolean;
};

function appendSheet(
  workbook: XLSX.WorkBook,
  name: string,
  rows: Array<Array<string | number | null>>
): void {
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), name);
}

function daftarRow(input: {
  no: number;
  nip: string;
  nama: string;
  latestAk: number | string | null;
}): Array<string | number | null> {
  const row = Array<string | number | null>(23).fill(null);
  row[0] = input.no;
  row[1] = 340000000 + input.no;
  row[2] = input.nip;
  row[6] = input.nama;
  row[7] = "Statistisi Ahli Pertama";
  row[8] = "Ahli Pertama";
  row[9] = 100;
  row[10] = 12.5;
  row[11] = "6500";
  row[12] = "Prov. Kalimantan Utara";
  row[14] = "III/a";
  row[18] = "Baik";
  row[19] = 1;
  row[22] = input.latestAk;
  return row;
}

function pak2026Row(input: {
  nama: string;
  predikat: string;
  pengali: number;
  staleAnchor: number;
}): Array<string | number | null> {
  const row = Array<string | number | null>(40).fill(null);
  row[0] = input.nama;
  row[1] = "Statistisi Ahli Pertama";
  row[2] = "Ahli Pertama";
  row[3] = 100;
  row[4] = 12.5;
  row[5] = "6500";
  row[6] = "Prov. Kalimantan Utara";
  row[7] = "III/a";
  row[8] = "Ahli Pertama III/a";
  row[9] = 50;
  row[10] = input.staleAnchor;
  row[11] = input.predikat;
  row[12] = input.pengali;
  row[13] = (12.5 * input.pengali) / 12;
  return row;
}

function makeSyntheticWorkbook(options: SyntheticOptions = {}): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new();
  appendSheet(workbook, "Bulan", [
    ["Bulan", null],
    ["Indeks Bulan", "Nama Bulan"],
    ...[
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember",
    ].map((nama, index) => [index + 1, nama]),
  ]);
  appendSheet(workbook, "Jafung", [
    ["Jabatan Fungsional", null, null],
    ["No", "Jabatan", "Koef_tahunan"],
    [1, "Ahli Pertama", 12.5],
  ]);
  appendSheet(workbook, "Nilai SKP", [
    ["Nilai SKP", null, null, null],
    ["No", "Nilai SKP", "Koef_SKP", "Pengali"],
    [1, "Sangat Baik", 150, 1.5],
    [2, "Baik", 100, 1],
  ]);
  if (!options.omitAkFungsional) {
    appendSheet(workbook, "AK_Fungsional", [
      ["AK Fungsional", null, null, null, null, null, null, null, null],
      Array(9).fill(null),
      ["No", "Kategori", "Jenjang", "Golongan", "Gabung", "Batas Bawah", "Batas Atas", "Nilai Dasar", "Nilai Batas Baru"],
      [1, "Keahlian", "Ahli Pertama", "III/a", "Ahli Pertama III/a", 100, 150, 100, 50],
    ]);
  }

  const daftarHeader = Array<string | null>(23).fill(null);
  daftarHeader[0] = "NO";
  daftarHeader[1] = "NIP BPS";
  daftarHeader[2] = "NIP";
  daftarHeader[6] = "Nama";
  daftarHeader[7] = "Jabatan";
  daftarHeader[8] = "Jenjang";
  daftarHeader[14] = "Gol.Akhir";
  daftarHeader[22] = "Nilai PAK 2025";
  appendSheet(workbook, "Daftar Pegawai (New)", [
    daftarHeader,
    daftarRow({
      no: 1,
      nip: "111111111111111111",
      nama: "Alpha, S.Tr.Stat.",
      latestAk: options.invalidAnchors ? "#N/A" : 50,
    }),
    daftarRow({
      no: 2,
      nip: "222222222222222222",
      nama: options.duplicateEmployeeNames
        ? "Alpha, S.Tr.Stat."
        : "Beta, S.Tr.Stat.",
      latestAk: options.invalidAnchors ? null : 90,
    }),
  ]);

  const pakHeader = Array<string | null>(40).fill(null);
  pakHeader[0] = "Nama";
  pakHeader[1] = "Jabatan";
  pakHeader[2] = "Jenjang";
  pakHeader[4] = "Koef Tahunan";
  pakHeader[7] = "Gol.Akhir";
  pakHeader[8] = "Gabung";
  pakHeader[9] = "Batas Atas";
  pakHeader[10] = "Nilai AK Integrasi";
  pakHeader[11] = "SKP 2024";
  pakHeader[12] = "Koef SKP";
  appendSheet(workbook, "PAK 2026", [
    Array(40).fill(null),
    pakHeader,
    // Deliberately opposite to Daftar order, with deliberately stale anchors.
    pak2026Row({ nama: "Beta, S.Tr.Stat.", predikat: "Baik", pengali: 1, staleAnchor: 999 }),
    pak2026Row({ nama: "Alpha, S.Tr.Stat.", predikat: "Sangat Baik", pengali: 1.5, staleAnchor: 888 }),
  ]);
  return workbook;
}

function withTempWorkbook<T>(workbook: XLSX.WorkBook, run: (path: string) => T): T {
  const directory = mkdtempSync(join(tmpdir(), "menara-pak-"));
  const path = join(directory, "fixture.xlsx");
  try {
    XLSX.writeFile(workbook, path);
    return run(path);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

describe("Proyeksi PAK workbook parser", () => {
  it.skipIf(!real.isPrivate)("captures the real workbook contract and reports known source anomalies", () => {
    const parsed = parsePakWorkbookFile(realWorkbook);

    assert.deepEqual(
      {
        bulan: parsed.references.bulan.length,
        jafung: parsed.references.jafung.length,
        nilaiSkp: parsed.references.nilaiSkp.length,
        akFungsional: parsed.references.akFungsional.length,
      },
      { bulan: 12, jafung: 8, nilaiSkp: 5, akFungsional: 17 }
    );
    assert.deepEqual(parsed.stats, {
      employeeRows: 160,
      validAnchors: 100,
      rejectedAnchors: 60,
      pak2026Rows: 153,
      uniquePak2026Names: 152,
    });

    const basran = parsed.records.find((row) => row.nip === "196508071986031003");
    assert.ok(basran);
    assert.equal(basran.nilaiPakTerbaru, 264.213);
    assert.equal(basran.proyeksi2026?.predikat, "Baik");
    assert.ok(parsed.issues.some((issue) => issue.code === "INVALID_LATEST_AK"));
    assert.ok(
      parsed.issues.some(
        (issue) =>
          issue.code === "DUPLICATE_PROJECTION_NAME" &&
          issue.nama === "Githa Nia Br Ginting, S.Tr.Stat."
      )
    );
  });

  it("links shuffled PAK rows by employee name and never trusts row position or cached anchor", () => {
    withTempWorkbook(makeSyntheticWorkbook(), (path) => {
      const parsed = parsePakWorkbookFile(path);
      const alpha = parsed.records.find((row) => row.nip === "111111111111111111");
      const beta = parsed.records.find((row) => row.nip === "222222222222222222");

      assert.ok(alpha && beta);
      assert.equal(alpha.nilaiPakTerbaru, 50);
      assert.equal(alpha.proyeksi2026?.predikat, "Sangat Baik");
      assert.equal(beta.nilaiPakTerbaru, 90);
      assert.equal(beta.proyeksi2026?.predikat, "Baik");
    });
  });

  it("rejects #N/A and blank anchors instead of coercing them to zero", () => {
    withTempWorkbook(makeSyntheticWorkbook({ invalidAnchors: true }), (path) => {
      const parsed = parsePakWorkbookFile(path);

      assert.equal(parsed.stats.validAnchors, 0);
      assert.equal(parsed.stats.rejectedAnchors, 2);
      assert.ok(parsed.records.every((row) => row.nilaiPakTerbaru === null));
      assert.equal(
        parsed.issues.filter((issue) => issue.code === "INVALID_LATEST_AK").length,
        2
      );
    });
  });

  it("fails fast when a required reference sheet is absent", () => {
    withTempWorkbook(makeSyntheticWorkbook({ omitAkFungsional: true }), (path) => {
      assert.throws(() => parsePakWorkbookFile(path), /AK_Fungsional/);
    });
  });

  it("does not attach one projection row to duplicate normalized employee names", () => {
    withTempWorkbook(makeSyntheticWorkbook({ duplicateEmployeeNames: true }), (path) => {
      const parsed = parsePakWorkbookFile(path);
      const alphaRows = parsed.records.filter(
        (row) => row.nama === "Alpha, S.Tr.Stat."
      );

      assert.equal(alphaRows.length, 2);
      assert.ok(alphaRows.every((row) => row.proyeksi2026 === null));
      assert.ok(
        parsed.issues.some((issue) => issue.code === "DUPLICATE_EMPLOYEE_NAME")
      );
    });
  });
});
