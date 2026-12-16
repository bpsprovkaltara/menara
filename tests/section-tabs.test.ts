import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  resolveActiveTab,
  type SectionTab,
} from "@/presentation/components/patterns/section-tabs";

const tab = (href: string, matchPrefixes?: string[]): SectionTab => ({
  href,
  label: href,
  matchPrefixes,
});

const KEPEGAWAIAN = [
  tab("/pegawai"),
  tab("/unit-kerja"),
  tab("/pegawai/status-data"),
];
const PERENCANAAN = [
  tab("/perencanaan"),
  tab("/perencanaan/peta-jabatan", ["/perencanaan/formasi"]),
  tab("/perencanaan/proyeksi"),
  tab("/perencanaan/rencana"),
];

describe("resolveActiveTab", () => {
  it("cocok persis pada root section", () => {
    assert.equal(resolveActiveTab("/perencanaan", PERENCANAAN), "/perencanaan");
  });

  it("anak route menyalakan tab-nya sendiri, bukan root", () => {
    assert.equal(
      resolveActiveTab("/perencanaan/proyeksi/abc123", PERENCANAAN),
      "/perencanaan/proyeksi"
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

  it("matchPrefixes menyalakan tab untuk rute anak yang tidak bersarang", () => {
    // Daftar formasi dilebur ke Peta Jabatan; detailnya tetap di
    // /perencanaan/formasi/{id} dan harus menyalakan tab Peta Jabatan,
    // bukan tab Ringkasan (/perencanaan) yang juga cocok prefix.
    assert.equal(
      resolveActiveTab("/perencanaan/formasi/abc123", PERENCANAAN),
      "/perencanaan/peta-jabatan"
    );
    assert.equal(
      resolveActiveTab("/perencanaan/formasi/abc123/kebutuhan", PERENCANAAN),
      "/perencanaan/peta-jabatan"
    );
  });

  it("prefix parsial bukan kecocokan", () => {
    assert.equal(resolveActiveTab("/pegawai-lama", KEPEGAWAIAN), undefined);
  });

  it("pathname di luar section tidak menyalakan tab apa pun", () => {
    assert.equal(resolveActiveTab("/mutasi", KEPEGAWAIAN), undefined);
  });
});
