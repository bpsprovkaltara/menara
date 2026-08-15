import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { AppRole } from "../src/generated/prisma/client";
import {
  isPathActiveInGroup,
  isSectionTabPath,
  type SectionTabGroup,
} from "../src/components/layout/section-tab-config";

describe("isSectionTabPath", () => {
  it("path yang jadi tab kepegawaian → true", () => {
    assert.equal(isSectionTabPath("/pegawai/status-data", "ADMIN"), true);
  });

  it("halaman detail dinamis bukan exact match → false", () => {
    assert.equal(isSectionTabPath("/pegawai/123", "ADMIN"), false);
  });

  it("KEPALA tidak ada di roles tab mutasi mana pun → 0 tab tersisa → false", () => {
    assert.equal(isSectionTabPath("/mutasi", "KEPALA"), false);
  });

  it("KEPALA menyisakan 2 tab di perencanaan (proyeksi, rencana) → true", () => {
    assert.equal(isSectionTabPath("/perencanaan/proyeksi", "KEPALA"), true);
  });

  it("halaman di luar semua grup → false", () => {
    assert.equal(isSectionTabPath("/sistem/audit", "ADMIN"), false);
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

  it("grup yang menyisakan >1 tab setelah filter role → true untuk exact match", () => {
    assert.equal(isPathActiveInGroup(duaTab, "/x", "ADMIN"), true);
  });
});
