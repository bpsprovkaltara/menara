/**
 * Pengelompokan satker di halaman detail tim: dalam cakupan vs masih aktif
 * di luar cakupan setelah cakupan dikecilkan.
 */

import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  satkerDalamCakupan,
  satkerLuarCakupanDenganAnggota,
} from "../src/app/(dashboard)/(kepegawaian)/tim-kerja/satker-sections";
import type { JenisSatker } from "../src/generated/prisma/client";

const units = [
  { id: "prov", name: "BPS Provinsi", jenisSatker: "PROVINSI" as JenisSatker },
  { id: "kab", name: "BPS Kabupaten Tarakan", jenisSatker: "KABUPATEN" as JenisSatker },
  { id: "kota", name: "BPS Kota", jenisSatker: "KOTA" as JenisSatker },
  { id: "bidang", name: "Bidang Statistik", jenisSatker: null },
];

describe("satkerDalamCakupan", () => {
  it("hanya satker yang jenisnya masih di cakupan", () => {
    const rows = satkerDalamCakupan(units, ["PROVINSI"]);
    assert.deepEqual(
      rows.map((s) => s.id),
      ["prov"],
    );
  });

  it("scope KEPALA memotong daftar dalam cakupan", () => {
    const rows = satkerDalamCakupan(
      units,
      ["PROVINSI", "KABUPATEN"],
      ["kab"],
    );
    assert.deepEqual(
      rows.map((s) => s.id),
      ["kab"],
    );
  });
});

describe("satkerLuarCakupanDenganAnggota", () => {
  it("satker dengan anggota aktif muncul setelah cakupan dikecilkan", () => {
    const luar = satkerLuarCakupanDenganAnggota(
      units,
      ["PROVINSI"],
      ["kab", "prov"],
    );
    assert.deepEqual(
      luar.map((s) => s.id),
      ["kab"],
    );
  });

  it("satker tanpa anggota aktif tidak masuk luar cakupan", () => {
    const luar = satkerLuarCakupanDenganAnggota(units, ["PROVINSI"], ["prov"]);
    assert.deepEqual(luar, []);
  });

  it("satker yang masih di cakupan tidak didobel ke luar cakupan", () => {
    const cakupan: JenisSatker[] = ["PROVINSI", "KABUPATEN"];
    const dalam = satkerDalamCakupan(units, cakupan);
    const luar = satkerLuarCakupanDenganAnggota(units, cakupan, [
      "prov",
      "kab",
      "kota",
    ]);
    assert.deepEqual(
      dalam.map((s) => s.id),
      ["prov", "kab"],
    );
    assert.deepEqual(
      luar.map((s) => s.id),
      ["kota"],
    );
  });

  it("unit tanpa jenisSatker diabaikan (bukan satker)", () => {
    const luar = satkerLuarCakupanDenganAnggota(units, ["PROVINSI"], ["bidang"]);
    assert.deepEqual(luar, []);
  });

  it("scope KEPALA memotong luar cakupan", () => {
    const luar = satkerLuarCakupanDenganAnggota(
      units,
      ["PROVINSI"],
      ["kab", "kota"],
      ["kab"],
    );
    assert.deepEqual(
      luar.map((s) => s.id),
      ["kab"],
    );
  });
});
