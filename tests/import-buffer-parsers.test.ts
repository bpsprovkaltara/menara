import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "vitest";
import { seedDataPath } from "../prisma/seed-data-path";
import {
  parseAbkWorkbookBuffer,
  parseAbkWorkbookFile,
} from "../src/infrastructure/abk/parse-abk-workbook";
import {
  parsePakWorkbookBuffer,
  parsePakWorkbookFile,
} from "../src/infrastructure/pak/parse-pak-workbook";

// Workbook asli hanya ada lokal di prisma/seed-data/private/.
const abk = seedDataPath("Alokasi Pegawai Menurut ABK Kepka 182 Tahun 2024.xlsx");
const pak = seedDataPath("Proyeksi PAK.xlsx");
const abkWorkbook = abk.path;
const pakWorkbook = pak.path;

describe("workbook buffer parsers", () => {
  it.skipIf(!abk.isPrivate)("parses ABK upload buffers the same way as local files", () => {
    const fromFile = parseAbkWorkbookFile(abkWorkbook);
    const fromBuffer = parseAbkWorkbookBuffer(
      readFileSync(abkWorkbook),
      abkWorkbook
    );

    assert.deepEqual(fromBuffer, fromFile);
  });

  it.skipIf(!pak.isPrivate)("parses PAK upload buffers the same way as local files", () => {
    const fromFile = parsePakWorkbookFile(pakWorkbook);
    const fromBuffer = parsePakWorkbookBuffer(
      readFileSync(pakWorkbook),
      pakWorkbook
    );

    assert.deepEqual(fromBuffer, fromFile);
  });
});
