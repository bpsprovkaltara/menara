-- Tim seragam + katalog jabatan penugasan.
-- Prisma --create-only would DROP COLUMN without copying data and would also
-- drop SQL-only indexes (trgm, fungsi_tim_kode_key, kode_eksternal, …).
-- This file is expand → backfill → contract so existing rows survive.
-- Collapse of duplicate TimKerja definitions is Task 11, not this migration.
-- tim_kerja_kode_eksternal_key and keanggotaan_tim_periode_check stay intact.

-- 1. Katalog
CREATE TABLE "jabatan_penugasan" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT,
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "jabatan_penugasan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX jabatan_penugasan_kode_key
  ON jabatan_penugasan (kode) WHERE deleted_at IS NULL;

INSERT INTO jabatan_penugasan (id, kode, nama, deskripsi, sort_order, created_at, updated_at)
VALUES
  (gen_random_uuid()::text, 'KETUA', 'Ketua', NULL, 10, NOW(), NOW()),
  (gen_random_uuid()::text, 'ANGGOTA', 'Anggota', NULL, 20, NOW(), NOW()),
  (gen_random_uuid()::text, 'GARDA', 'Garda', NULL, 30, NOW(), NOW()),
  (gen_random_uuid()::text, 'PPK', 'PPK', NULL, 40, NOW(), NOW()),
  (gen_random_uuid()::text, 'PENGELOLA_APLIKASI', 'Pengelola Aplikasi Internal', NULL, 50, NOW(), NOW()),
  (gen_random_uuid()::text, 'BENDAHARA_PENGELUARAN', 'Bendahara Pengeluaran', NULL, 60, NOW(), NOW());

-- 2. Expand tim_kerja
ALTER TABLE "tim_kerja" ADD COLUMN "berlaku_pada_jenis_satker" "JenisSatker"[];
ALTER TABLE "tim_kerja" ADD COLUMN "tgl_mulai" DATE;
ALTER TABLE "tim_kerja" ADD COLUMN "tgl_selesai" DATE;

-- Cakupan dari jenis satker unit asal; fallback ketiga jenis (spec §7.2)
UPDATE "tim_kerja" t
SET "berlaku_pada_jenis_satker" = ARRAY(
  SELECT DISTINCT u."jenis_satker"
  FROM "unit_kerja" u
  WHERE u.id = t."unit_kerja_id" AND u."jenis_satker" IS NOT NULL
)::"JenisSatker"[];

UPDATE "tim_kerja"
SET "berlaku_pada_jenis_satker" = ARRAY['PROVINSI','KABUPATEN','KOTA']::"JenisSatker"[]
WHERE "berlaku_pada_jenis_satker" IS NULL OR cardinality("berlaku_pada_jenis_satker") = 0;

ALTER TABLE "tim_kerja" ALTER COLUMN "berlaku_pada_jenis_satker" SET NOT NULL;
ALTER TABLE "tim_kerja" ALTER COLUMN "fungsi_tim_id" DROP NOT NULL;

-- Optional fungsiTimId: Prisma default onDelete is SetNull.
ALTER TABLE "tim_kerja" DROP CONSTRAINT "tim_kerja_fungsi_tim_id_fkey";
ALTER TABLE "tim_kerja" ADD CONSTRAINT "tim_kerja_fungsi_tim_id_fkey"
  FOREIGN KEY ("fungsi_tim_id") REFERENCES "fungsi_tim"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 3. Expand keanggotaan
ALTER TABLE "keanggotaan_tim" ADD COLUMN "unit_kerja_id" TEXT;
ALTER TABLE "keanggotaan_tim" ADD COLUMN "jabatan_penugasan_id" TEXT;

UPDATE "keanggotaan_tim" k
SET "unit_kerja_id" = t."unit_kerja_id"
FROM "tim_kerja" t
WHERE t.id = k."tim_kerja_id";

UPDATE "keanggotaan_tim" k
SET "jabatan_penugasan_id" = jp.id
FROM "jabatan_penugasan" jp
WHERE jp.kode = CASE k.peran
  WHEN 'KETUA' THEN 'KETUA'
  WHEN 'WAKIL' THEN 'ANGGOTA'
  WHEN 'ANGGOTA' THEN 'ANGGOTA'
END
AND jp.deleted_at IS NULL;

ALTER TABLE "keanggotaan_tim" ALTER COLUMN "unit_kerja_id" SET NOT NULL;
ALTER TABLE "keanggotaan_tim" ALTER COLUMN "jabatan_penugasan_id" SET NOT NULL;

ALTER TABLE "keanggotaan_tim"
  ADD CONSTRAINT "keanggotaan_tim_unit_kerja_id_fkey"
  FOREIGN KEY ("unit_kerja_id") REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "keanggotaan_tim"
  ADD CONSTRAINT "keanggotaan_tim_jabatan_penugasan_id_fkey"
  FOREIGN KEY ("jabatan_penugasan_id") REFERENCES "jabatan_penugasan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 4. Slot default KETUA+ANGGOTA per definisi (spec §7.3)
CREATE TABLE "tim_jabatan_penugasan" (
    "tim_kerja_id" TEXT NOT NULL,
    "jabatan_penugasan_id" TEXT NOT NULL,
    CONSTRAINT "tim_jabatan_penugasan_pkey" PRIMARY KEY ("tim_kerja_id","jabatan_penugasan_id")
);
ALTER TABLE "tim_jabatan_penugasan"
  ADD CONSTRAINT "tim_jabatan_penugasan_tim_kerja_id_fkey"
  FOREIGN KEY ("tim_kerja_id") REFERENCES "tim_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tim_jabatan_penugasan"
  ADD CONSTRAINT "tim_jabatan_penugasan_jabatan_penugasan_id_fkey"
  FOREIGN KEY ("jabatan_penugasan_id") REFERENCES "jabatan_penugasan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO tim_jabatan_penugasan (tim_kerja_id, jabatan_penugasan_id)
SELECT t.id, jp.id
FROM tim_kerja t
CROSS JOIN jabatan_penugasan jp
WHERE jp.kode IN ('KETUA', 'ANGGOTA') AND t.deleted_at IS NULL AND jp.deleted_at IS NULL;

-- 5. Contract: drop index/kolom/enum lama
DROP INDEX IF EXISTS keanggotaan_tim_primary_aktif_key;
DROP INDEX IF EXISTS keanggotaan_tim_ketua_aktif_key;
DROP INDEX IF EXISTS keanggotaan_tim_pegawai_tim_aktif_key;
DROP INDEX IF EXISTS tim_kerja_unit_fungsi_key;
DROP INDEX IF EXISTS tim_kerja_unit_kerja_id_idx;

ALTER TABLE "keanggotaan_tim" DROP COLUMN "peran";
ALTER TABLE "keanggotaan_tim" DROP COLUMN "jenis";
ALTER TABLE "tim_kerja" DROP CONSTRAINT IF EXISTS "tim_kerja_unit_kerja_id_fkey";
ALTER TABLE "tim_kerja" DROP COLUMN "unit_kerja_id";

DROP TYPE "PeranTim";
DROP TYPE "JenisKeanggotaan";

CREATE UNIQUE INDEX keanggotaan_tim_aktif_per_pegawai_tim_satker
  ON keanggotaan_tim (tim_kerja_id, unit_kerja_id, pegawai_id)
  WHERE tgl_selesai IS NULL;

CREATE INDEX "keanggotaan_tim_unit_kerja_id_idx" ON "keanggotaan_tim"("unit_kerja_id");
