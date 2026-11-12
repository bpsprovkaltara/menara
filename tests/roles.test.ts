import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { AdminRole } from "@/generated/prisma/client";
import {
  AppRole,
  canApproveUsulan,
  canManageRole,
  canWrite,
  defaultActiveRole,
  hasRole,
  legacyAdminRoleToAppRole,
  normalizeOwnedRoles,
  roleHomePath,
} from "@/shared/lib/roles";

describe("multi-role helpers", () => {
  it("maps legacy AdminRole values to the new four-role taxonomy", () => {
    assert.equal(legacyAdminRoleToAppRole(AdminRole.SUPER_ADMIN), AppRole.SUPER_ADMIN);
    assert.equal(legacyAdminRoleToAppRole(AdminRole.HR_ADMIN), AppRole.ADMIN);
    assert.equal(legacyAdminRoleToAppRole(AdminRole.HR_VIEWER), AppRole.KEPALA);
    assert.equal(legacyAdminRoleToAppRole(AdminRole.EMPLOYEE), AppRole.PEGAWAI);
  });

  it("normalizes owned roles, deduplicates them, and gives linked users PEGAWAI", () => {
    assert.deepEqual(
      normalizeOwnedRoles([AppRole.ADMIN, AppRole.ADMIN], true),
      [AppRole.ADMIN, AppRole.PEGAWAI]
    );
  });

  it("chooses a valid default active role using privilege order", () => {
    assert.equal(
      defaultActiveRole([AppRole.PEGAWAI, AppRole.KEPALA], AppRole.ADMIN),
      AppRole.KEPALA
    );
    assert.equal(defaultActiveRole([], null), AppRole.PEGAWAI);
  });

  it("checks active/owned roles explicitly", () => {
    assert.equal(hasRole([AppRole.ADMIN], AppRole.ADMIN), true);
    assert.equal(hasRole([AppRole.PEGAWAI], AppRole.ADMIN), false);
  });

  it("limits role assignment by actor privilege", () => {
    assert.equal(canManageRole(AppRole.SUPER_ADMIN, AppRole.SUPER_ADMIN), true);
    assert.equal(canManageRole(AppRole.ADMIN, AppRole.PEGAWAI), true);
    assert.equal(canManageRole(AppRole.ADMIN, AppRole.KEPALA), true);
    assert.equal(canManageRole(AppRole.ADMIN, AppRole.ADMIN), false);
    assert.equal(canManageRole(AppRole.ADMIN, AppRole.SUPER_ADMIN), false);
  });

  it("routes role switchers to the correct home path", () => {
    assert.equal(roleHomePath(AppRole.PEGAWAI), "/saya");
    assert.equal(roleHomePath(AppRole.KEPALA), "/dashboard");
  });

  it("canApproveUsulan mengizinkan SUPER_ADMIN, ADMIN, dan KEPALA saja", () => {
    assert.equal(canApproveUsulan(AppRole.SUPER_ADMIN), true);
    assert.equal(canApproveUsulan(AppRole.ADMIN), true);
    assert.equal(canApproveUsulan(AppRole.KEPALA), true);
    assert.equal(canApproveUsulan(AppRole.PEGAWAI), false);
  });

  it("regresi: canWrite tetap menolak KEPALA (gate approval bukan write borongan)", () => {
    assert.equal(canWrite(AppRole.SUPER_ADMIN), true);
    assert.equal(canWrite(AppRole.ADMIN), true);
    assert.equal(canWrite(AppRole.KEPALA), false);
    assert.equal(canWrite(AppRole.PEGAWAI), false);
  });
});
