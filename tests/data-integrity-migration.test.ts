import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "bun:test";

const migrationPath = join(
  process.cwd(),
  "prisma/migrations/20260703000001_data_integrity_hardening/migration.sql"
);

function migrationSql(): string {
  return readFileSync(migrationPath, "utf8");
}

describe("data integrity hardening migration", () => {
  it("adds partial unique indexes for active soft-delete rows", () => {
    const sql = migrationSql();

    assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS "pegawai_nip_active_key"/);
    assert.match(sql, /WHERE "deleted_at" IS NULL/);
    assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS "formasi_jabatan_active_natural_key"/);
    assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS "penugasan_jabatan_one_active_per_pegawai_key"/);
    assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS "usulan_kenaikan_pangkat_one_active_per_pegawai_key"/);
  });

  it("adds database check constraints for bounded domain values", () => {
    const sql = migrationSql();

    assert.match(sql, /ak_bulanan_bulan_check/);
    assert.match(sql, /skenario_proyeksi_bulan_mulai_check/);
    assert.match(sql, /penugasan_jabatan_tanggal_check/);
    assert.match(sql, /kebutuhan_pegawai_non_negative_check/);
  });

  it("adds usulan snapshots and status history", () => {
    const sql = migrationSql();

    assert.match(sql, /"pegawai_nip_snapshot"/);
    assert.match(sql, /"periode_tanggal_efektif_snapshot"/);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS "usulan_status_history"/);
    assert.match(sql, /"usulan_status_history_usulan_id_fkey"/);
  });

  it("adds query-support indexes for history and employee search", () => {
    const sql = migrationSql();

    assert.match(sql, /riwayat_jabatan_pegawai_id_tgl_mulai_idx/);
    assert.match(sql, /dokumen_kepegawaian_pegawai_jenis_deleted_uploaded_idx/);
    assert.match(sql, /penetapan_pak_pegawai_tanggal_idx/);
    assert.match(sql, /CREATE EXTENSION IF NOT EXISTS pg_trgm/);
    assert.match(sql, /pegawai_nama_lengkap_trgm_idx/);
  });
});
