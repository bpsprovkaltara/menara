-- Dua penjaga ini hilang tanpa sengaja: PostgreSQL ikut membuang index dan
-- constraint yang menyentuh kolom yang di-drop.
--   - formasi_jabatan_active_natural_key menyebut nama_jabatan (dibuang
--     20260829020000_formasi_jabatan_lepas_nama)
--   - kebutuhan_pegawai_non_negative_check menyebut existing (dibuang
--     20260831113603_drop_kebutuhan_pegawai_existing)
-- Versi baru masing-masing hanya menyebut kolom yang memang dijaganya.

DROP INDEX IF EXISTS "formasi_jabatan_active_natural_key";

CREATE UNIQUE INDEX IF NOT EXISTS "formasi_jabatan_aktif_satker_jabatan_key"
  ON "formasi_jabatan"("satker_id", "jabatan_id")
  WHERE "deleted_at" IS NULL;

ALTER TABLE "kebutuhan_pegawai"
  DROP CONSTRAINT IF EXISTS "kebutuhan_pegawai_kebutuhan_non_negative_check";

ALTER TABLE "kebutuhan_pegawai"
  ADD CONSTRAINT "kebutuhan_pegawai_kebutuhan_non_negative_check"
  CHECK ("kebutuhan" >= 0) NOT VALID;

ALTER TABLE "kebutuhan_pegawai"
  VALIDATE CONSTRAINT "kebutuhan_pegawai_kebutuhan_non_negative_check";
