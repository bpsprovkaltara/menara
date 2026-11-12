import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import * as XLSX from "@e965/xlsx";
import { buildPegawaiSyncTemplate } from "../src/infrastructure/pegawai/build-pegawai-sync-template";
import { parsePegawaiWorkbook } from "../src/core/use-cases/pegawai/SyncPegawaiFromExcel";

describe("pegawai sync template", () => {
  it("keeps the import sheet empty and fictional data in a separate example sheet", () => {
    const buffer = buildPegawaiSyncTemplate();
    const workbook = XLSX.read(buffer, { type: "buffer" });

    assert.deepEqual(workbook.SheetNames, ["Pegawai", "Petunjuk", "Contoh"]);
    assert.deepEqual(parsePegawaiWorkbook(buffer), []);

    const exampleRows = XLSX.utils.sheet_to_json<unknown[]>(
      workbook.Sheets.Contoh,
      { header: 1 }
    );
    assert.equal(exampleRows[1][1], "199001012020121001");
    assert.equal(exampleRows[1][2], "Contoh Pegawai");
  });
});
