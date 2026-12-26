import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "bun:test";
import {
  buildSidebarGroups,
  findActiveIconKey,
  findActiveNavId,
  parseStoredCollapsed,
  serializeCollapsed,
  SIDEBAR_COOKIE,
} from "../src/presentation/components/layout/dashboard-shell-helpers";
import {
  buildNavItemsForRole,
  type NavItem,
} from "../src/presentation/components/layout/nav-config";
import { AppRole } from "../src/generated/prisma/enums";

const items: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", group: "ringkasan" },
  { href: "/pegawai", label: "Pegawai", icon: "pegawai", group: "kepegawaian" },
  { href: "/sistem/pengguna", label: "Pengguna", icon: "pengguna", group: "sistem" },
];

describe("dashboard shell adapters", () => {
  it("keeps the persistent sidebar visible from the tablet breakpoint", () => {
    const shellSource = readFileSync(
      new URL("../src/presentation/components/layout/dashboard-shell.tsx", import.meta.url),
      "utf8",
    );

    assert.match(shellSource, /desktopBreakpoint="md"/);
    assert.match(shellSource, /mainClassName="menara-main-scroll overflow-x-hidden/);
    assert.match(shellSource, /SIDEBAR_COOKIE/);
    // Nilai awal berasal dari server (cookie), bukan dari efek setelah mount: tanpa kedipan expand.
    assert.match(shellSource, /useState\(initialCollapsed\)/);
    assert.doesNotMatch(shellSource, /usePersistedCollapsed/);
  });

  it("keeps the cookie name in a non-client module so the server layout reads a string", () => {
    // Diimpor dari modul "use client", konstanta ini menjadi client reference dan cookie tak pernah cocok.
    assert.equal(SIDEBAR_COOKIE, "menara.sidebarCollapsed.v1");
  });

  it("maps serializable navigation to titled DS groups in declared order", () => {
    const groups = buildSidebarGroups(items);

    assert.deepEqual(
      groups.map((group) => group.title),
      [undefined, "Kepegawaian", "Sistem"],
    );
    assert.equal(groups[1]?.items[0]?.id, "/pegawai");
    assert.equal(groups[1]?.items[0]?.href, "/pegawai");
    assert.ok(groups[1]?.items[0]?.icon);
  });

  it("drops groups no nav item belongs to", () => {
    const groups = buildSidebarGroups([items[0]!]);

    assert.equal(groups.length, 1);
    assert.equal(groups[0]?.items.length, 1);
  });

  it("uses the longest matching route and keeps dashboard exact", () => {
    assert.equal(findActiveNavId("/pegawai/123", items), "/pegawai");
    assert.equal(findActiveNavId("/dashboard/ringkasan", items), undefined);
    assert.equal(findActiveNavId("/tidak-ada", items), undefined);
  });

  it("reads the versioned collapsed preference directly", () => {
    assert.equal(parseStoredCollapsed("true"), true);
    assert.equal(parseStoredCollapsed("false"), false);
    assert.equal(parseStoredCollapsed(null), false);
    assert.equal(serializeCollapsed(true), "true");
    assert.equal(serializeCollapsed(false), "false");
  });

  it("K3: Kepegawaian tetap sejajar sementara modul proses bertingkat untuk ADMIN", () => {
    const adminItems = buildNavItemsForRole(AppRole.ADMIN, { bolehAntrean: true });
    const kepegawaian = adminItems.filter((item) => item.group === "kepegawaian");

    assert.deepEqual(
      kepegawaian.map((item) => item.href),
      ["/pegawai", "/unit-kerja", "/pegawai/status-data", "/layanan"],
    );
    assert.equal(kepegawaian[0]?.children, undefined);
    assert.equal(kepegawaian[1]?.children, undefined);
    assert.equal(kepegawaian[2]?.children, undefined);
    // Layanan punya sub-item bila pengguna punya akses Antrean atau Petugas Layanan.
    assert.deepEqual(
      kepegawaian[3]?.children?.map((c) => c.href),
      ["/layanan", "/layanan/antrean", "/layanan/petugas"],
    );

    // Perencanaan: tiga menu sesuai urutan kerja; halaman lain lewat tab.
    const perencanaan = adminItems.find((item) => item.href === "/perencanaan");
    assert.deepEqual(
      perencanaan?.children?.map((c) => [c.href, c.label]),
      [
        ["/perencanaan", "Kondisi Formasi"],
        ["/perencanaan/peta-jabatan", "Formasi & Penempatan"],
        ["/perencanaan/rencana", "Rencana & Proyeksi"],
      ],
    );

    // Persiapan data ABK pindah ke Sistem › Referensi ABK.
    const referensi = adminItems.find((item) => item.href === "/perencanaan/jabatan");
    assert.equal(referensi?.label, "Referensi ABK");
    assert.equal(referensi?.group, "sistem");
    assert.deepEqual(referensi?.matchPrefixes, ["/perencanaan/pemetaan-nama"]);
  });

  it("memfilter anak navigasi per peran (KEPALA & PEGAWAI)", () => {
    const kepalaItems = buildNavItemsForRole(AppRole.KEPALA);
    const perencanaanKepala = kepalaItems.find((item) => item.href === "/perencanaan");
    assert.deepEqual(
      perencanaanKepala?.children?.map((c) => [c.href, c.label]),
      [
        ["/kepala/abk", "Kondisi Formasi"],
        ["/perencanaan/rencana", "Rencana & Proyeksi"],
      ],
    );
    // Kondisi ABK tidak lagi berdiri sendiri; Referensi ABK khusus admin.
    assert.equal(kepalaItems.some((item) => item.label === "Kondisi ABK"), false);
    assert.equal(kepalaItems.find((item) => item.href === "/perencanaan/jabatan"), undefined);
    assert.equal(kepalaItems.find((item) => item.href === "/kenaikan-pangkat"), undefined);
    assert.equal(kepalaItems.find((item) => item.href === "/layanan")?.children, undefined);

    const pegawaiBiasa = buildNavItemsForRole(AppRole.PEGAWAI);
    assert.equal(pegawaiBiasa.find((item) => item.href === "/layanan")?.children, undefined);

    const pegawaiPetugas = buildNavItemsForRole(AppRole.PEGAWAI, { bolehAntrean: true });
    assert.deepEqual(
      pegawaiPetugas.find((item) => item.href === "/layanan")?.children?.map((c) => c.href),
      ["/layanan", "/layanan/antrean"],
    );
  });

  it("memetakan item bertingkat ke AppSidebar dengan ID induk terpisah dari anak pertama", () => {
    const adminItems = buildNavItemsForRole(AppRole.ADMIN, { bolehAntrean: true });
    const groups = buildSidebarGroups(adminItems);
    const proses = groups.find((g) => g.title === "Proses");
    const perencanaan = proses?.items.find((i) => i.label === "Perencanaan");

    assert.equal(perencanaan?.id, "group:/perencanaan");
    assert.equal(perencanaan?.href, undefined);
    assert.equal(perencanaan?.children?.[0]?.id, "/perencanaan");
    assert.equal(perencanaan?.children?.[0]?.href, "/perencanaan");
  });

  it("findActiveNavId menyinkronkan sub-navigasi, tautan konten utama, matchPrefixes, dan ?dari=antrean", () => {
    const adminItems = buildNavItemsForRole(AppRole.ADMIN, { bolehAntrean: true });

    // Kepegawaian sejajar: /pegawai/status-data tidak boleh menyalakan /pegawai
    assert.equal(findActiveNavId("/pegawai/status-data", adminItems), "/pegawai/status-data");
    assert.equal(findActiveNavId("/pegawai/abc123", adminItems), "/pegawai");

    // Modul proses: Ringkasan vs sub-halaman yang dibuka dari tautan di konten utama
    assert.equal(findActiveNavId("/perencanaan", adminItems), "/perencanaan");
    assert.equal(findActiveNavId("/perencanaan/peta-jabatan", adminItems), "/perencanaan/peta-jabatan");
    assert.equal(findActiveNavId("/perencanaan/formasi/abc123", adminItems), "/perencanaan/peta-jabatan");
    assert.equal(findActiveNavId("/perencanaan/formasi/abc123/kebutuhan", adminItems), "/perencanaan/peta-jabatan");
    assert.equal(findActiveNavId("/perencanaan/rencana/2026", adminItems), "/perencanaan/rencana");
    // Halaman saudara yang dicapai lewat tab menyalakan menu induknya.
    assert.equal(findActiveNavId("/perencanaan/penempatan", adminItems), "/perencanaan/peta-jabatan");
    assert.equal(findActiveNavId("/perencanaan/antrean", adminItems), "/perencanaan/peta-jabatan");
    assert.equal(findActiveNavId("/perencanaan/proyeksi", adminItems), "/perencanaan/rencana");
    // Item tanpa anak juga bisa punya matchPrefixes (Referensi ABK).
    assert.equal(findActiveNavId("/perencanaan/jabatan", adminItems), "/perencanaan/jabatan");
    assert.equal(findActiveNavId("/perencanaan/pemetaan-nama", adminItems), "/perencanaan/jabatan");

    const kepalaItems = buildNavItemsForRole(AppRole.KEPALA);
    assert.equal(findActiveNavId("/kepala/abk", kepalaItems), "/kepala/abk");
    assert.equal(findActiveNavId("/perencanaan/antrean", kepalaItems), "/kepala/abk");
    assert.equal(findActiveNavId("/kenaikan-pangkat/usulan", adminItems), "/kenaikan-pangkat/usulan");
    assert.equal(findActiveNavId("/mutasi/pegawai", adminItems), "/mutasi/pegawai");

    // Layanan: detail tiket dari Antrean tetap menyalakan Antrean
    assert.equal(findActiveNavId("/layanan/tiket-1", adminItems), "/layanan");
    assert.equal(findActiveNavId("/layanan/tiket-1", adminItems, "antrean"), "/layanan/antrean");

    // Ikon breadcrumb mengikuti item aktif
    assert.equal(findActiveIconKey("/perencanaan/formasi/abc", adminItems), "perencanaan");
    assert.equal(findActiveIconKey("/unit-kerja", adminItems), "unitKerja");
  });
});
