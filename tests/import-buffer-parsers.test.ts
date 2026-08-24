import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "vitest";
import {
  parseAbkWorkbookBuffer,
  parseAbkWorkbookFile,
} from "../src/infrastructure/abk/parse-abk-workbook";
import {
  parsePakWorkbookBuffer,
  parsePakWorkbookFile,
} from "../src/infrastructure/pak/parse-pak-workbook";

const root = join(__dirname, "..");
const abkWorkbook = join(
  root,
  "docs",
  "resources",
  "Alokasi Pegawai Menurut ABK Kepka 182 Tahun 2024.xlsx"
);
const pakWorkbook = join(root, "docs", "resources", "Proyeksi PAK.xlsx");

describe("workbook buffer parsers", () => {
  it("parses ABK upload buffers the same way as local files", () => {
    const fromFile = parseAbkWorkbookFile(abkWorkbook);
    const fromBuffer = parseAbkWorkbookBuffer(
      readFileSync(abkWorkbook),
      abkWorkbook
    );

    assert.deepEqual(fromBuffer, fromFile);
  });

  it("parses PAK upload buffers the same way as local files", () => {
    const fromFile = parsePakWorkbookFile(pakWorkbook);
    const fromBuffer = parsePakWorkbookBuffer(
      readFileSync(pakWorkbook),
      pakWorkbook
    );

    assert.deepEqual(fromBuffer, fromFile);
  });
});
