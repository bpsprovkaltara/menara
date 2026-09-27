-- Fondasi Bagian 2: unit kerja dikenali lewat (Kode.Org, Wilayah) SIMPEG dan
-- menyebut jabatan resmi kepalanya (Peraturan BPS 5/2023 Pasal 25).

ALTER TABLE "unit_kerja"
  ADD COLUMN "wilayah" TEXT,
  ADD COLUMN "jabatan_kepala_id" TEXT;

ALTER TABLE "unit_kerja"
  ADD CONSTRAINT "unit_kerja_jabatan_kepala_id_fkey"
  FOREIGN KEY ("jabatan_kepala_id") REFERENCES "jabatan"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "unit_kerja_jabatan_kepala_id_idx" ON "unit_kerja"("jabatan_kepala_id");

-- Kode.Org saja tidak unik: kelima BPS Kabupaten/Kota sama-sama 92800.
CREATE UNIQUE INDEX "unit_kerja_kode_org_wilayah_aktif_key"
  ON "unit_kerja"("kode_org", "wilayah")
  WHERE "deleted_at" IS NULL;
