-- Complete grade references required by skilled functional positions.
INSERT INTO "golongan" (
  "id", "kode", "jabatan_normal", "batas_bawah", "batas_atas",
  "nilai_dasar", "created_at", "updated_at"
)
VALUES
  ('22000000-0000-4000-8000-000000000001', 'II/a', 'Pemula',   25,  40, 25, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('22000000-0000-4000-8000-000000000002', 'II/b', 'Terampil', 40,  60, 40, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('22000000-0000-4000-8000-000000000003', 'II/c', 'Terampil', 60,  80, 40, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('22000000-0000-4000-8000-000000000004', 'II/d', 'Terampil', 80, 100, 40, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("kode") DO NOTHING;

UPDATE "pegawai" p
SET "golongan_id" = g."id", "updated_at" = CURRENT_TIMESTAMP
FROM "golongan" g
WHERE p."golongan_id" IS NULL
  AND LOWER(TRIM(p."golongan")) = LOWER(g."kode")
  AND g."kode" IN ('II/a', 'II/b', 'II/c', 'II/d');
