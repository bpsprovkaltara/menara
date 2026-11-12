import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "bun:test";
import * as XLSX from "@e965/xlsx";

import { parsePakWorkbookFile } from "../src/infrastructure/pak/parse-pak-workbook";
import { makeSyntheticWorkbook } from "./helpers/pak-workbook";

const syntheticWorkbook = join(__dirname, "fixtures/pak-sintetis.xlsx");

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
  it("captures the committed workbook contract and reports synthetic source anomalies", () => {
    const parsed = parsePakWorkbookFile(syntheticWorkbook);
    assert.deepEqual(
      {
        bulan: parsed.references.bulan.length,
        jafung: parsed.references.jafung.length,
        nilaiSkp: parsed.references.nilaiSkp.length,
        akFungsional: parsed.references.akFungsional.length,
      },
      { bulan: 12, jafung: 1, nilaiSkp: 2, akFungsional: 1 }
    );
    assert.deepEqual(parsed.stats, {
      employeeRows: 2, validAnchors: 2, rejectedAnchors: 0,
      pak2026Rows: 2, uniquePak2026Names: 2,
    });
    const alpha = parsed.records.find((row) => row.nip === "111111111111111111");
    assert.ok(alpha);
    assert.equal(alpha.nilaiPakTerbaru, 50);
    assert.equal(alpha.proyeksi2026?.predikat, "Sangat Baik");
    assert.equal(alpha.proyeksi2026?.akBulanan, 1.5625);
    assert.deepEqual(parsed.issues, []);
  });

  it("reports duplicate projections and invalid anchors without inventing a match", () => {
    const workbook = makeSyntheticWorkbook({ invalidAnchors: true });
    const sheet = workbook.Sheets["PAK 2026"];
    XLSX.utils.sheet_add_aoa(sheet, [XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 })[3]], { origin: "A5" });
    withTempWorkbook(workbook, (path) => {
      const parsed = parsePakWorkbookFile(path);
      assert.equal(parsed.stats.rejectedAnchors, 2);
      assert.equal(parsed.stats.pak2026Rows, 3);
      assert.equal(parsed.stats.uniquePak2026Names, 2);
      assert.ok(parsed.issues.some((issue) => issue.code === "INVALID_LATEST_AK"));
      assert.ok(parsed.issues.some((issue) => issue.code === "DUPLICATE_PROJECTION_NAME"));
      assert.equal(parsed.records[0].proyeksi2026, null);
    });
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
