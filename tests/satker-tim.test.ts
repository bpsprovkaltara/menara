import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  naikkanKeSatker,
  jenisSatkerDariUnitIds,
} from "../src/shared/lib/satker-tim";

const units = [
  { id: "prov", parentId: null, jenisSatker: "PROVINSI" as const },
  { id: "bidang", parentId: "prov", jenisSatker: null },
  { id: "kab", parentId: null, jenisSatker: "KABUPATEN" as const },
  { id: "yatim", parentId: null, jenisSatker: null },
];

describe("naikkanKeSatker", () => {
  it("mengembalikan diri sendiri bila sudah satker", () => {
    assert.deepEqual(naikkanKeSatker(units, "prov"), {
      id: "prov",
      jenisSatker: "PROVINSI",
    });
  });
  it("naik ke induk satker", () => {
    assert.deepEqual(naikkanKeSatker(units, "bidang"), {
      id: "prov",
      jenisSatker: "PROVINSI",
    });
  });
  it("null bila rantai tidak punya jenisSatker", () => {
    assert.equal(naikkanKeSatker(units, "yatim"), null);
  });
  it("null bila id tidak ada", () => {
    assert.equal(naikkanKeSatker(units, "ghost"), null);
  });
});

describe("jenisSatkerDariUnitIds", () => {
  it("mengumpulkan jenis dari satker dan anak yang dinaikkan", () => {
    const set = jenisSatkerDariUnitIds(units, ["bidang", "kab"]);
    assert.equal(set.has("PROVINSI"), true);
    assert.equal(set.has("KABUPATEN"), true);
    assert.equal(set.has("KOTA"), false);
  });
  it("set kosong untuk id tanpa satker", () => {
    assert.equal(jenisSatkerDariUnitIds(units, ["yatim"]).size, 0);
  });
});
