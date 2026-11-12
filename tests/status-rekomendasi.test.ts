import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { jalurKepalaPegawai, statusRekomendasi } from "../src/core/services/status-rekomendasi";

const units = [
  { id: "prov", parentId: null, kepalaId: "k-prov" },
  { id: "nnk", parentId: "prov", kepalaId: "k-nnk" },
  { id: "trk", parentId: "prov", kepalaId: null },
];

describe("jalurKepalaPegawai", () => {
  it("pegawai BPS Nunukan: dua kepala sampai BPS Provinsi", () => {
    assert.deepEqual(
      jalurKepalaPegawai(units, { id: "p1", unitKerjaId: "nnk" }).map((j) => j.kepalaId),
      ["k-nnk", "k-prov"]
    );
  });
  it("unit tanpa kepala dilewati (kekosongan tidak membekukan usul — SE BKN 1/SE/I/2021)", () => {
    assert.deepEqual(
      jalurKepalaPegawai(units, { id: "p2", unitKerjaId: "trk" }).map((j) => j.kepalaId),
      ["k-prov"]
    );
  });
  it("kepala tidak menilai dirinya sendiri", () => {
    assert.deepEqual(
      jalurKepalaPegawai(units, { id: "k-nnk", unitKerjaId: "nnk" }).map((j) => j.kepalaId),
      ["k-prov"]
    );
  });
});

describe("statusRekomendasi", () => {
  const jalur = jalurKepalaPegawai(units, { id: "p1", unitKerjaId: "nnk" });
  it("belum ada yang memberi → TIDAK_ADA", () => {
    assert.deepEqual(statusRekomendasi(jalur, []), { status: "TIDAK_ADA" });
  });
  it("sebagian → MENUNGGU dengan daftar kepala yang ditunggu", () => {
    const s = statusRekomendasi(jalur, ["k-nnk"]);
    assert.equal(s.status, "MENUNGGU");
    if (s.status === "MENUNGGU") assert.deepEqual(s.menunggu.map((m) => m.kepalaId), ["k-prov"]);
  });
  it("semua kepala di jalur → BERLAKU", () => {
    assert.deepEqual(statusRekomendasi(jalur, ["k-prov", "k-nnk"]), { status: "BERLAKU" });
  });
  it("pemberi di luar jalur (kepala yang sudah dicabut) tidak dihitung", () => {
    assert.equal(statusRekomendasi(jalur, ["k-lama"]).status, "TIDAK_ADA");
  });
  it("jalur kosong tanpa pemberi → TIDAK_ADA", () => {
    assert.deepEqual(statusRekomendasi([], []), { status: "TIDAK_ADA" });
  });
});
