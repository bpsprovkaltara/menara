import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildCrumbs } from "../src/presentation/components/layout/breadcrumb-config";
import {
  buildNavItemsForRole,
  type NavItem,
} from "../src/presentation/components/layout/nav-config";
import { AppRole } from "../src/generated/prisma/enums";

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
      label: "Formasi & Penempatan",
      isLast: false,
    });
    assert.equal(crumbs[2]?.href, "/perencanaan/formasi/123");
  });

  it("/layanan terlihat untuk keempat peran, dengan crumb Antrean dan Ajukan", () => {
    for (const role of Object.values(AppRole)) {
      const items = buildNavItemsForRole(role);
      assert.ok(items.some((n) => n.href === "/layanan"), role);
      assert.deepEqual(
        buildCrumbs("/layanan/antrean", items, {}).map((c) => c.label),
        ["Layanan Kepegawaian", "Antrean"],
      );
      assert.equal(buildCrumbs("/layanan/baru", items, {})[1]?.label, "Ajukan");
    }
    // Segmen yang sama di modul lain tidak ikut berubah.
    assert.equal(buildCrumbs("/perencanaan/antrean", navItems, {})[1]?.label, "Belum Ditempatkan");
  });

  it("title-case untuk segmen tak dikenal", () => {
    const crumbs = buildCrumbs("/pegawai/status-data", navItems, {});

    assert.equal(crumbs[1]?.label, "Status Data");
  });

  it("mempertahankan label induk modul dan memakai label anak pada navigasi bertingkat", () => {
    const adminItems = buildNavItemsForRole(AppRole.ADMIN, { bolehAntrean: true });

    assert.deepEqual(
      buildCrumbs("/perencanaan", adminItems, {}).map((c) => c.label),
      ["Perencanaan"],
    );
    assert.deepEqual(
      buildCrumbs("/perencanaan/peta-jabatan", adminItems, {}).map((c) => c.label),
      ["Perencanaan", "Formasi & Penempatan"],
    );
    assert.deepEqual(
      buildCrumbs("/perencanaan/penempatan", adminItems, {}).map((c) => c.label),
      ["Perencanaan", "Ubah Penempatan"],
    );
    assert.deepEqual(
      buildCrumbs("/perencanaan/pemetaan-nama", adminItems, {}).map((c) => c.label),
      ["Perencanaan", "Pemetaan Nama ABK"],
    );
    assert.deepEqual(
      buildCrumbs("/kenaikan-pangkat/usulan", adminItems, {}).map((c) => c.label),
      ["Kenaikan Pangkat", "Usulan KP"],
    );
    assert.deepEqual(
      buildCrumbs("/layanan/petugas", adminItems, {}).map((c) => c.label),
      ["Layanan Kepegawaian", "Petugas Layanan"],
    );
  });
});
