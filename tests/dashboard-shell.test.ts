import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "bun:test";
import {
  buildSidebarGroups,
  findActiveNavId,
  parseStoredCollapsed,
  serializeCollapsed,
  SIDEBAR_COOKIE,
} from "../src/presentation/components/layout/dashboard-shell-helpers";
import type { NavItem } from "../src/presentation/components/layout/nav-config";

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
});
