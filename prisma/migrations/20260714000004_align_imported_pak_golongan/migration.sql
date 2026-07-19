-- An imported anchor is a workbook-period snapshot. Its relation must match
-- the workbook grade snapshot, while Pegawai remains untouched.
UPDATE "penetapan_pak" p
SET "golongan_id" = g."id", "updated_at" = CURRENT_TIMESTAMP
FROM "golongan" g
WHERE p."sumber_data" = 'EXCEL_IMPORT'::"SumberDataPak"
  AND LOWER(TRIM(p."golongan_kode_snapshot")) = LOWER(g."kode")
  AND p."golongan_id" IS DISTINCT FROM g."id";
