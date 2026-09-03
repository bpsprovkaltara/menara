import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { buildCrumbs } from "../src/presentation/components/layout/breadcrumb-config";
import type { NavItem } from "../src/presentation/components/layout/nav-config";

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", group: "ringkasan" },
  { href: "/pegawai", label: "Pegawai", icon: "pegawai", group: "kepegawaian" },
  { href: "/kenaikan-pangkat", label: "Kenaikan Pangkat", icon: "pak", group: "proses" },
];

describe("buildCrumbs", () => {
  it("kosong untuk root", () => {
    assert.deepEqual(buildCrumbs("/", navItems, {}), []);
  });

  it("memakai label nav untuk segmen top-level", () => {
    const crumbs = buildCrumbs("/kenaikan-pangkat", navItems, {});

    assert.deepEqual(crumbs, [
      { href: "/kenaikan-pangkat", label: "Kenaikan Pangkat", isLast: true },
    ]);
  });

  it("memakai override dinamis untuk segmen ID dan menandai leaf", () => {
    const pathname = "/pegawai/11111111-1111-1111-1111-111111111111";
    const crumbs = buildCrumbs(pathname, navItems, { [pathname]: "Budi Santoso" });

    assert.deepEqual(
      crumbs.map((c) => c.label),
      ["Pegawai", "Budi Santoso"],
    );
    assert.equal(crumbs[0]?.isLast, false);
    assert.equal(crumbs[1]?.isLast, true);
  });

  it("jatuh ke \"Detail\" bila segmen ID tanpa override", () => {
    const crumbs = buildCrumbs("/pegawai/123", navItems, {});

    assert.equal(crumbs[1]?.label, "Detail");
  });

  it("crumb rute yang dilebur menunjuk ke penggantinya", () => {
    // /perencanaan/formasi kini hanya redirect; crumb induk halaman detail
    // harus langsung ke Peta Jabatan, bukan mengandalkan redirect.
    const crumbs = buildCrumbs("/perencanaan/formasi/123", navItems, {});

    assert.deepEqual(crumbs[1], {
      href: "/perencanaan/peta-jabatan",
      label: "Peta Jabatan",
      isLast: false,
    });
    assert.equal(crumbs[2]?.href, "/perencanaan/formasi/123");
  });

  it("title-case untuk segmen tak dikenal", () => {
    const crumbs = buildCrumbs("/pegawai/status-data", navItems, {});

    assert.equal(crumbs[1]?.label, "Status Data");
  });
});
