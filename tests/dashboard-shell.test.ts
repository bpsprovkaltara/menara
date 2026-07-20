import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  buildSidebarGroups,
  findActiveNavId,
  parseStoredCollapsed,
  serializeCollapsed,
} from "../src/components/layout/dashboard-shell-helpers";
import type { NavItem } from "../src/components/layout/nav-config";

const items: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/pegawai", label: "Pegawai", icon: "pegawai" },
  { href: "/sistem/pengguna", label: "Pengguna", icon: "pengguna" },
];

describe("dashboard shell adapters", () => {
  it("maps serializable navigation to DS groups and icons", () => {
    const groups = buildSidebarGroups(items);

    assert.equal(groups.length, 1);
    assert.equal(groups[0]?.items[1]?.id, "/pegawai");
    assert.equal(groups[0]?.items[1]?.href, "/pegawai");
    assert.ok(groups[0]?.items[1]?.icon);
  });

  it("uses the longest matching route and keeps dashboard exact", () => {
    assert.equal(findActiveNavId("/pegawai/123", items), "/pegawai");
    assert.equal(findActiveNavId("/dashboard/ringkasan", items), undefined);
    assert.equal(findActiveNavId("/tidak-ada", items), undefined);
  });

  it("inverts the legacy sidebarExpanded preference", () => {
    assert.equal(parseStoredCollapsed("true"), false);
    assert.equal(parseStoredCollapsed("false"), true);
    assert.equal(parseStoredCollapsed(null), false);
    assert.equal(serializeCollapsed(true), "false");
    assert.equal(serializeCollapsed(false), "true");
  });
});
