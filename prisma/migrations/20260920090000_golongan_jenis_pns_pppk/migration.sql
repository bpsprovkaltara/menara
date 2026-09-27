-- Golongan PNS dan PPPK dalam satu tabel referensi. Ambang angka kredit
-- menjadi nullable karena hanya berlaku untuk golongan PNS.
CREATE TYPE "JenisGolongan" AS ENUM ('PNS', 'PPPK');

ALTER TABLE "golongan"
  ADD COLUMN "jenis" "JenisGolongan" NOT NULL DEFAULT 'PNS';

ALTER TABLE "golongan"
  ALTER COLUMN "batas_bawah" DROP NOT NULL,
  ALTER COLUMN "batas_atas" DROP NOT NULL,
  ALTER COLUMN "nilai_dasar" DROP NOT NULL;

DROP INDEX IF EXISTS "golongan_kode_key";

CREATE UNIQUE INDEX "golongan_jenis_kode_key" ON "golongan"("jenis", "kode");
