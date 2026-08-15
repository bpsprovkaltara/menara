import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { resolveActiveTab } from "../src/components/ui/section-tabs";

const KEPEGAWAIAN = ["/pegawai", "/unit-kerja", "/pegawai/status-data"];
const PERENCANAAN = [
  "/perencanaan",
  "/perencanaan/formasi",
  "/perencanaan/peta-jabatan",
  "/perencanaan/proyeksi",
  "/perencanaan/rencana",
];

describe("resolveActiveTab", () => {
  it("cocok persis pada root section", () => {
    assert.equal(resolveActiveTab("/perencanaan", PERENCANAAN), "/perencanaan");
  });

  it("anak route menyalakan tab-nya sendiri, bukan root", () => {
    assert.equal(
      resolveActiveTab("/perencanaan/formasi/abc123", PERENCANAAN),
      "/perencanaan/formasi"
    );
  });

  it("halaman detail menyalakan tab induk", () => {
    assert.equal(resolveActiveTab("/pegawai/abc123", KEPEGAWAIAN), "/pegawai");
    assert.equal(
      resolveActiveTab("/pegawai/abc123/edit", KEPEGAWAIAN),
      "/pegawai"
    );
  });

  it("tab bersarang menang atas tab induk yang juga cocok prefix", () => {
    // Regresi: /pegawai/status-data cocok dengan /pegawai DAN dirinya sendiri.
    // Tanpa aturan terpanjang-menang, dua tab menyala sekaligus.
    assert.equal(
      resolveActiveTab("/pegawai/status-data", KEPEGAWAIAN),
      "/pegawai/status-data"
    );
  });

  it("prefix parsial bukan kecocokan", () => {
    assert.equal(resolveActiveTab("/pegawai-lama", KEPEGAWAIAN), undefined);
  });

  it("pathname di luar section tidak menyalakan tab apa pun", () => {
    assert.equal(resolveActiveTab("/mutasi", KEPEGAWAIAN), undefined);
  });
});
