import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { AppRole } from "../src/generated/prisma/client";
import {
  isPathActiveInGroup,
  isSectionTabPath,
  type SectionTabGroup,
} from "../src/presentation/components/layout/section-tab-config";

describe("isSectionTabPath", () => {
  it("tab tanpa hideBreadcrumbOnMatch tidak lagi menyembunyikan breadcrumb → false", () => {
    assert.equal(isSectionTabPath("/pegawai/status-data", "ADMIN"), false);
  });

  it("halaman detail dinamis bukan exact match → false", () => {
    assert.equal(isSectionTabPath("/pegawai/123", "ADMIN"), false);
  });

  it("KEPALA tidak ada di roles tab mutasi mana pun → 0 tab tersisa → false", () => {
    assert.equal(isSectionTabPath("/mutasi", "KEPALA"), false);
  });

  it("tab proyeksi tanpa hideBreadcrumbOnMatch tetap tidak disuppress → false", () => {
    assert.equal(isSectionTabPath("/perencanaan/proyeksi", "KEPALA"), false);
  });

  it("halaman di luar semua grup → false", () => {
    assert.equal(isSectionTabPath("/sistem/audit", "ADMIN"), false);
  });

  it("halaman detail periode Rencana (bukan exact match) tetap true lewat hideBreadcrumbOnMatch", () => {
    assert.equal(
      isSectionTabPath("/perencanaan/rencana/11111111-1111-1111-1111-111111111111", "ADMIN"),
      true
    );
  });

  it("hideBreadcrumbOnMatch tidak bocor ke tab lain — detail formasi tetap false (breadcrumb tetap tampil)", () => {
    assert.equal(
      isSectionTabPath("/perencanaan/formasi/11111111-1111-1111-1111-111111111111", "ADMIN"),
      false
    );
  });
});

describe("isPathActiveInGroup — aturan >1 tab", () => {
  // Data asli tidak punya kombinasi role yang pas menyisakan 1 tab, jadi
  // aturan ">1" diuji langsung lewat grup sintetis yang menyisakannya.
  const satuTab: SectionTabGroup = {
    key: "kepegawaian",
    label: "Satu Tab Saja",
    tabs: [{ href: "/x", label: "X", roles: [AppRole.ADMIN] }],
  };
  const duaTab: SectionTabGroup = {
    key: "kepegawaian",
    label: "Dua Tab",
    tabs: [
      { href: "/x", label: "X", roles: [AppRole.ADMIN] },
      { href: "/y", label: "Y", roles: [AppRole.ADMIN] },
    ],
  };

  it("grup yang menyisakan tepat 1 tab setelah filter role → false", () => {
    assert.equal(isPathActiveInGroup(satuTab, "/x", "ADMIN"), false);
  });

  it("tab tanpa hideBreadcrumbOnMatch TIDAK disuppress meski >1 tab dan exact match", () => {
    assert.equal(isPathActiveInGroup(duaTab, "/x", "ADMIN"), false);
  });

  it("tab dengan hideBreadcrumbOnMatch cocok lewat matchPrefixes, bukan cuma exact", () => {
    const rollup: SectionTabGroup = {
      key: "perencanaan",
      label: "Rollup",
      tabs: [
        { href: "/x", label: "X", roles: [AppRole.ADMIN] },
        {
          href: "/y",
          label: "Y",
          matchPrefixes: ["/y"],
          hideBreadcrumbOnMatch: true,
          roles: [AppRole.ADMIN],
        },
      ],
    };
    assert.equal(isPathActiveInGroup(rollup, "/y/anak", "ADMIN"), true);
  });

  it("tab tanpa hideBreadcrumbOnMatch TIDAK cocok lewat matchPrefixes (perilaku lama)", () => {
    const tanpaRollup: SectionTabGroup = {
      key: "perencanaan",
      label: "Tanpa Rollup",
      tabs: [
        { href: "/x", label: "X", roles: [AppRole.ADMIN] },
        {
          href: "/y",
          label: "Y",
          matchPrefixes: ["/y"],
          roles: [AppRole.ADMIN],
        },
      ],
    };
    assert.equal(isPathActiveInGroup(tanpaRollup, "/y/anak", "ADMIN"), false);
  });
});
