import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { jalurKeAkar } from "../src/shared/lib/pohon-satker";

// Pohon satker mengikuti Peraturan BPS 5/2023 Pasal 8.
const units = [
  { id: "prov", parentId: null, jenisSatker: "PROVINSI" as const },
  { id: "nnk", parentId: "prov", jenisSatker: "KABUPATEN" as const },
  { id: "trk", parentId: "prov", jenisSatker: "KOTA" as const },
  { id: "siklus-a", parentId: "siklus-b", jenisSatker: "KABUPATEN" as const },
  { id: "siklus-b", parentId: "siklus-a", jenisSatker: "KABUPATEN" as const },
];

describe("jalurKeAkar", () => {
  it("BPS Nunukan → BPS Provinsi", () => {
    assert.deepEqual(jalurKeAkar(units, "nnk"), ["nnk", "prov"]);
  });
  it("berhenti saat siklus", () => {
    assert.deepEqual(jalurKeAkar(units, "siklus-a"), ["siklus-a", "siklus-b"]);
  });
  it("id tak dikenal → jalur kosong", () => {
    assert.deepEqual(jalurKeAkar(units, "hantu"), []);
  });
});
