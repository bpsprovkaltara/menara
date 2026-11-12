import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "bun:test";

const migrationPath = join(
  process.cwd(),
  "prisma/migrations/20260704000001_add_multi_role_access/migration.sql"
);

function migrationSql(): string {
  return readFileSync(migrationPath, "utf8");
}

describe("multi-role access migration", () => {
  it("creates AppRole and user_roles", () => {
    const sql = migrationSql();

    assert.match(sql, /CREATE TYPE "AppRole" AS ENUM/);
    assert.match(sql, /'SUPER_ADMIN'/);
    assert.match(sql, /'ADMIN'/);
    assert.match(sql, /'KEPALA'/);
    assert.match(sql, /'PEGAWAI'/);
    assert.match(sql, /CREATE TABLE "user_roles"/);
    assert.match(sql, /CONSTRAINT "user_roles_user_id_role_key" UNIQUE/);
  });

  it("backfills legacy roles and linked employee access", () => {
    const sql = migrationSql();

    assert.match(sql, /WHEN 'HR_ADMIN' THEN 'ADMIN'::"AppRole"/);
    assert.match(sql, /WHEN 'HR_VIEWER' THEN 'KEPALA'::"AppRole"/);
    assert.match(sql, /WHEN 'EMPLOYEE' THEN 'PEGAWAI'::"AppRole"/);
    assert.match(sql, /"pegawai_id" IS NOT NULL/);
  });
});
