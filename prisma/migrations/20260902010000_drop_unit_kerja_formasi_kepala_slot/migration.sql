-- Penanda kursi kepala per-satker digantikan turunan dari Jabatan.kepala_satker.
ALTER TABLE "unit_kerja" DROP CONSTRAINT "unit_kerja_formasi_kepala_id_fkey";
ALTER TABLE "unit_kerja" DROP COLUMN "formasi_kepala_id";
