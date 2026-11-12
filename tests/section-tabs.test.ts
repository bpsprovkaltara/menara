import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  resolveActiveTab,
  type SectionTab,
} from "@/presentation/components/patterns/section-tabs";
import { resolveSectionTabsForGroup } from "../src/presentation/components/layout/section-tab-config";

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

  it("konfigurasi asli: detail formasi menyalakan tab Peta Jabatan", () => {
    const { tabs } = resolveSectionTabsForGroup("perencanaan", "ADMIN");

    assert.equal(
      tabs.some((t) => t.href === "/perencanaan/formasi"),
      false,
      "tab Formasi sudah dilebur, tidak boleh muncul lagi"
    );
    assert.equal(
      resolveActiveTab("/perencanaan/formasi/abc123", tabs),
      "/perencanaan/peta-jabatan"
    );
  });

  it("konfigurasi asli: tab Rencana tampil sebelum Proyeksi", () => {
    const { tabs } = resolveSectionTabsForGroup("perencanaan", "ADMIN");
    const idxRencana = tabs.findIndex((t) => t.href === "/perencanaan/rencana");
    const idxProyeksi = tabs.findIndex((t) => t.href === "/perencanaan/proyeksi");

    assert.ok(idxRencana >= 0 && idxProyeksi >= 0);
    assert.ok(idxRencana < idxProyeksi);
  });

  it("konfigurasi asli: detail periode Rencana menyalakan tab Rencana", () => {
    const { tabs } = resolveSectionTabsForGroup("perencanaan", "ADMIN");

    assert.equal(
      resolveActiveTab("/perencanaan/rencana/abc123", tabs),
      "/perencanaan/rencana"
    );
  });
});
