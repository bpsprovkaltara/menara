import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { kumpulkanSubtreeUnit } from "../src/shared/lib/kepala-scope";

const units = [
  { id: "prov", parentId: null, jenisSatker: "PROVINSI" as const },
  { id: "nnk", parentId: "prov", jenisSatker: "KABUPATEN" as const },
  { id: "trk", parentId: "prov", jenisSatker: "KOTA" as const },
];

describe("scope KEPALA pada pohon Peraturan BPS 5/2023 Pasal 8", () => {
  it("Kepala BPS Provinsi melihat seluruh Kaltara", () => {
    assert.deepEqual(kumpulkanSubtreeUnit(units, "prov").sort(), ["nnk", "prov", "trk"]);
  });
  it("Kepala BPS Nunukan tidak melihat satker lain", () => {
    assert.deepEqual(kumpulkanSubtreeUnit(units, "nnk"), ["nnk"]);
  });
});
