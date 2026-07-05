-- Harden soft-delete uniqueness, historical snapshots, workflow history, and
-- basic domain constraints. Existing rows are backfilled before NOT NULL
-- snapshot columns are enforced.

-- ─── Soft-delete-aware uniqueness ───────────────────────────────────────────

DROP INDEX IF EXISTS "users_email_key";
DROP INDEX IF EXISTS "users_pegawai_id_key";
DROP INDEX IF EXISTS "unit_kerja_kode_bps_key";
DROP INDEX IF EXISTS "unit_kerja_code_deleted_at_key";
DROP INDEX IF EXISTS "pegawai_kinara_user_id_key";
DROP INDEX IF EXISTS "pegawai_nip_key";
DROP INDEX IF EXISTS "pegawai_nip_bps_key";
DROP INDEX IF EXISTS "pegawai_email_key";
DROP INDEX IF EXISTS "pegawai_username_key";

CREATE UNIQUE INDEX IF NOT EXISTS "users_email_active_key"
  ON "users"("email")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "users_pegawai_id_active_key"
  ON "users"("pegawai_id")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "unit_kerja_code_active_key"
  ON "unit_kerja"("code")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "unit_kerja_kode_bps_active_key"
  ON "unit_kerja"("kode_bps")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "pegawai_kinara_user_id_active_key"
  ON "pegawai"("kinara_user_id")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "pegawai_nip_active_key"
  ON "pegawai"("nip")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "pegawai_nip_bps_active_key"
  ON "pegawai"("nip_bps")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "pegawai_email_active_key"
  ON "pegawai"("email")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "pegawai_username_active_key"
  ON "pegawai"("username")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "formasi_jabatan_active_natural_key"
  ON "formasi_jabatan"(
    "satker_id",
    "nama_jabatan",
    "jenis_jabatan",
    COALESCE("jenjang_jabatan_id", '__NULL__')
  )
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "penugasan_jabatan_one_active_per_pegawai_key"
  ON "penugasan_jabatan"("pegawai_id")
  WHERE "tgl_selesai" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "usulan_kenaikan_pangkat_one_active_per_pegawai_key"
  ON "usulan_kenaikan_pangkat"("pegawai_id")
  WHERE "status_usulan" IN ('DRAFT', 'SIAP_VERIFIKASI', 'SIAP_USUL');

-- ─── Query-support indexes ─────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS "riwayat_jabatan_pegawai_id_tgl_mulai_idx"
  ON "riwayat_jabatan"("pegawai_id", "tgl_mulai" DESC);

CREATE INDEX IF NOT EXISTS "dokumen_kepegawaian_pegawai_jenis_deleted_uploaded_idx"
  ON "dokumen_kepegawaian"("pegawai_id", "jenis", "deleted_at", "uploaded_at" DESC);

CREATE INDEX IF NOT EXISTS "penetapan_pak_pegawai_tanggal_idx"
  ON "penetapan_pak"("pegawai_id", "tanggal_pak" DESC);

CREATE INDEX IF NOT EXISTS "usulan_kenaikan_pangkat_status_created_idx"
  ON "usulan_kenaikan_pangkat"("status_usulan", "created_at" DESC);

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "pegawai_nama_lengkap_trgm_idx"
  ON "pegawai" USING GIN ("nama_lengkap" gin_trgm_ops)
  WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "pegawai_nip_trgm_idx"
  ON "pegawai" USING GIN ("nip" gin_trgm_ops)
  WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "pegawai_email_trgm_idx"
  ON "pegawai" USING GIN ("email" gin_trgm_ops)
  WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "pegawai_jabatan_trgm_idx"
  ON "pegawai" USING GIN ("jabatan" gin_trgm_ops)
  WHERE "deleted_at" IS NULL;

-- ─── Snapshot fields for promotion proposals ────────────────────────────────

ALTER TABLE "usulan_kenaikan_pangkat"
  ADD COLUMN IF NOT EXISTS "pegawai_nip_snapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "pegawai_nama_snapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "golongan_awal_kode_snapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "golongan_tujuan_kode_snapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "periode_nama_snapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "periode_tanggal_efektif_snapshot" DATE,
  ADD COLUMN IF NOT EXISTS "ak_formula_version" TEXT NOT NULL DEFAULT 'AK_USULAN_V1',
  ADD COLUMN IF NOT EXISTS "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "usulan_kenaikan_pangkat" u
SET
  "pegawai_nip_snapshot" = COALESCE(p."nip", ''),
  "pegawai_nama_snapshot" = COALESCE(p."nama_lengkap", ''),
  "golongan_awal_kode_snapshot" =
    (SELECT ga."kode" FROM "golongan" ga WHERE ga."id" = u."golongan_awal_id"),
  "golongan_tujuan_kode_snapshot" =
    (SELECT gt."kode" FROM "golongan" gt WHERE gt."id" = u."golongan_tujuan_id"),
  "periode_nama_snapshot" =
    (SELECT pkp."nama" FROM "periode_kenaikan_pangkat" pkp WHERE pkp."id" = u."periode_id"),
  "periode_tanggal_efektif_snapshot" =
    (SELECT pkp."tanggal_efektif" FROM "periode_kenaikan_pangkat" pkp WHERE pkp."id" = u."periode_id")
FROM "pegawai" p
WHERE p."id" = u."pegawai_id";

ALTER TABLE "usulan_kenaikan_pangkat"
  ALTER COLUMN "pegawai_nip_snapshot" SET NOT NULL,
  ALTER COLUMN "pegawai_nama_snapshot" SET NOT NULL;

-- ─── Status history ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "usulan_status_history" (
  "id" TEXT NOT NULL,
  "usulan_id" TEXT NOT NULL,
  "from_status" "StatusUsulan" NOT NULL,
  "to_status" "StatusUsulan" NOT NULL,
  "actor_id" TEXT,
  "catatan" TEXT,
  "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "usulan_status_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "usulan_status_history_usulan_id_occurred_at_idx"
  ON "usulan_status_history"("usulan_id", "occurred_at");

ALTER TABLE "usulan_status_history" DROP CONSTRAINT IF EXISTS "usulan_status_history_usulan_id_fkey";
ALTER TABLE "usulan_status_history"
  ADD CONSTRAINT "usulan_status_history_usulan_id_fkey"
  FOREIGN KEY ("usulan_id")
  REFERENCES "usulan_kenaikan_pangkat"("id")
  ON DELETE CASCADE
  ON UPDATE CASCADE;

-- ─── Conservative hard-delete behavior for historical tables ────────────────

ALTER TABLE "profil_pengembangan" DROP CONSTRAINT IF EXISTS "profil_pengembangan_pegawai_id_fkey";
ALTER TABLE "riwayat_jabatan" DROP CONSTRAINT IF EXISTS "riwayat_jabatan_pegawai_id_fkey";
ALTER TABLE "dokumen_kepegawaian" DROP CONSTRAINT IF EXISTS "dokumen_kepegawaian_pegawai_id_fkey";
ALTER TABLE "penugasan_jabatan" DROP CONSTRAINT IF EXISTS "penugasan_jabatan_formasi_jabatan_id_fkey";
ALTER TABLE "penugasan_jabatan" DROP CONSTRAINT IF EXISTS "penugasan_jabatan_pegawai_id_fkey";
ALTER TABLE "penetapan_pak" DROP CONSTRAINT IF EXISTS "penetapan_pak_pegawai_id_fkey";
ALTER TABLE "ak_bulanan" DROP CONSTRAINT IF EXISTS "ak_bulanan_pegawai_id_fkey";
ALTER TABLE "skenario_proyeksi" DROP CONSTRAINT IF EXISTS "skenario_proyeksi_pegawai_id_fkey";
ALTER TABLE "usulan_kenaikan_pangkat" DROP CONSTRAINT IF EXISTS "usulan_kenaikan_pangkat_pegawai_id_fkey";
ALTER TABLE "penilaian_mutasi" DROP CONSTRAINT IF EXISTS "penilaian_mutasi_pegawai_id_fkey";
ALTER TABLE "penilaian_tugas_belajar" DROP CONSTRAINT IF EXISTS "penilaian_tugas_belajar_pegawai_id_fkey";

ALTER TABLE "profil_pengembangan"
  ADD CONSTRAINT "profil_pengembangan_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "riwayat_jabatan"
  ADD CONSTRAINT "riwayat_jabatan_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "dokumen_kepegawaian"
  ADD CONSTRAINT "dokumen_kepegawaian_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "penugasan_jabatan"
  ADD CONSTRAINT "penugasan_jabatan_formasi_jabatan_id_fkey"
  FOREIGN KEY ("formasi_jabatan_id") REFERENCES "formasi_jabatan"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "penugasan_jabatan"
  ADD CONSTRAINT "penugasan_jabatan_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "penetapan_pak"
  ADD CONSTRAINT "penetapan_pak_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ak_bulanan"
  ADD CONSTRAINT "ak_bulanan_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "skenario_proyeksi"
  ADD CONSTRAINT "skenario_proyeksi_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "usulan_kenaikan_pangkat"
  ADD CONSTRAINT "usulan_kenaikan_pangkat_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "penilaian_mutasi"
  ADD CONSTRAINT "penilaian_mutasi_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "penilaian_tugas_belajar"
  ADD CONSTRAINT "penilaian_tugas_belajar_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Bounded domain checks ──────────────────────────────────────────────────

ALTER TABLE "ak_bulanan"
  DROP CONSTRAINT IF EXISTS "ak_bulanan_bulan_check",
  DROP CONSTRAINT IF EXISTS "ak_bulanan_tahun_check",
  DROP CONSTRAINT IF EXISTS "ak_bulanan_non_negative_check";
ALTER TABLE "skenario_proyeksi"
  DROP CONSTRAINT IF EXISTS "skenario_proyeksi_bulan_mulai_check",
  DROP CONSTRAINT IF EXISTS "skenario_proyeksi_tahun_mulai_check";
ALTER TABLE "detail_skenario_proyeksi"
  DROP CONSTRAINT IF EXISTS "detail_skenario_proyeksi_bulan_check",
  DROP CONSTRAINT IF EXISTS "detail_skenario_proyeksi_tahun_check",
  DROP CONSTRAINT IF EXISTS "detail_skenario_proyeksi_ak_manual_check";
ALTER TABLE "penugasan_jabatan"
  DROP CONSTRAINT IF EXISTS "penugasan_jabatan_tanggal_check";
ALTER TABLE "riwayat_jabatan"
  DROP CONSTRAINT IF EXISTS "riwayat_jabatan_tanggal_check";
ALTER TABLE "kebutuhan_pegawai"
  DROP CONSTRAINT IF EXISTS "kebutuhan_pegawai_tahun_check",
  DROP CONSTRAINT IF EXISTS "kebutuhan_pegawai_non_negative_check";
ALTER TABLE "kebutuhan_pegawai_detail"
  DROP CONSTRAINT IF EXISTS "kebutuhan_pegawai_detail_non_negative_check";
ALTER TABLE "penetapan_pak"
  DROP CONSTRAINT IF EXISTS "penetapan_pak_non_negative_check";
ALTER TABLE "usulan_kenaikan_pangkat"
  DROP CONSTRAINT IF EXISTS "usulan_kenaikan_pangkat_ak_non_negative_check";
ALTER TABLE "parameter_poin"
  DROP CONSTRAINT IF EXISTS "parameter_poin_range_check";

ALTER TABLE "ak_bulanan"
  ADD CONSTRAINT "ak_bulanan_bulan_check"
  CHECK ("bulan" BETWEEN 1 AND 12) NOT VALID,
  ADD CONSTRAINT "ak_bulanan_tahun_check"
  CHECK ("tahun" BETWEEN 2000 AND 2100) NOT VALID,
  ADD CONSTRAINT "ak_bulanan_non_negative_check"
  CHECK (
    ("ak_manual" IS NULL OR "ak_manual" >= 0)
    AND "ak_final" >= 0
  ) NOT VALID;

ALTER TABLE "skenario_proyeksi"
  ADD CONSTRAINT "skenario_proyeksi_bulan_mulai_check"
  CHECK ("bulan_mulai" BETWEEN 1 AND 12) NOT VALID,
  ADD CONSTRAINT "skenario_proyeksi_tahun_mulai_check"
  CHECK ("tahun_mulai" BETWEEN 2000 AND 2100) NOT VALID;

ALTER TABLE "detail_skenario_proyeksi"
  ADD CONSTRAINT "detail_skenario_proyeksi_bulan_check"
  CHECK ("bulan" BETWEEN 1 AND 12) NOT VALID,
  ADD CONSTRAINT "detail_skenario_proyeksi_tahun_check"
  CHECK ("tahun" BETWEEN 2000 AND 2100) NOT VALID,
  ADD CONSTRAINT "detail_skenario_proyeksi_ak_manual_check"
  CHECK ("ak_manual" IS NULL OR "ak_manual" >= 0) NOT VALID;

ALTER TABLE "penugasan_jabatan"
  ADD CONSTRAINT "penugasan_jabatan_tanggal_check"
  CHECK (
    "tgl_mulai" IS NULL
    OR "tgl_selesai" IS NULL
    OR "tgl_selesai" >= "tgl_mulai"
  ) NOT VALID;

ALTER TABLE "riwayat_jabatan"
  ADD CONSTRAINT "riwayat_jabatan_tanggal_check"
  CHECK ("tgl_selesai" IS NULL OR "tgl_selesai" >= "tgl_mulai") NOT VALID;

ALTER TABLE "kebutuhan_pegawai"
  ADD CONSTRAINT "kebutuhan_pegawai_tahun_check"
  CHECK ("tahun" BETWEEN 2000 AND 2100) NOT VALID,
  ADD CONSTRAINT "kebutuhan_pegawai_non_negative_check"
  CHECK ("kebutuhan" >= 0 AND "existing" >= 0) NOT VALID;

ALTER TABLE "kebutuhan_pegawai_detail"
  ADD CONSTRAINT "kebutuhan_pegawai_detail_non_negative_check"
  CHECK ("jumlah" >= 0) NOT VALID;

ALTER TABLE "penetapan_pak"
  ADD CONSTRAINT "penetapan_pak_non_negative_check"
  CHECK ("nilai_pak_lama" >= 0 AND "nilai_ak_integrasi" >= 0) NOT VALID;

ALTER TABLE "usulan_kenaikan_pangkat"
  ADD CONSTRAINT "usulan_kenaikan_pangkat_ak_non_negative_check"
  CHECK ("ak_saat_usul" >= 0) NOT VALID;

ALTER TABLE "parameter_poin"
  ADD CONSTRAINT "parameter_poin_range_check"
  CHECK (
    "poin" >= 0
    AND ("nilai_min" IS NULL OR "nilai_max" IS NULL OR "nilai_max" >= "nilai_min")
  ) NOT VALID;
