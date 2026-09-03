-- Penanda kursi kepala per-satker digantikan turunan dari Jabatan.kepala_satker.
-- IF EXISTS: environment yang pernah `db:push` bisa punya nama constraint
-- berbeda atau kolom sudah hilang; jangan gagalkan deploy karenanya.
ALTER TABLE "unit_kerja" DROP CONSTRAINT IF EXISTS "unit_kerja_formasi_kepala_id_fkey";
ALTER TABLE "unit_kerja" DROP COLUMN IF EXISTS "formasi_kepala_id";
