-- Link anchors imported before skilled grade references were completed.
UPDATE "penetapan_pak" p
SET "golongan_id" = g."id", "updated_at" = CURRENT_TIMESTAMP
FROM "golongan" g
WHERE p."golongan_id" IS NULL
  AND LOWER(TRIM(p."golongan_kode_snapshot")) = LOWER(g."kode");
