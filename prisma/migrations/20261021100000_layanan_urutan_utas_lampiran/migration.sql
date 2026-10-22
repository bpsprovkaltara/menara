-- Urutan utas tiket dan lampiran per pesan dari kolom eksplisit, bukan dari
-- created_at: milidetik bisa seri antar-transaksi, dan now() selalu seri dalam
-- satu transaksi (seluruh lampiran satu pesan).

-- DropIndex
DROP INDEX "tiket_entri_tiket_id_created_at_idx";

-- DropIndex (digantikan unique (entri_id, urutan) yang berawalan entri_id)
DROP INDEX "tiket_lampiran_entri_id_idx";

-- AlterTable
ALTER TABLE "tiket_entri" ADD COLUMN     "urutan" BIGSERIAL NOT NULL;

-- Backfill: ADD COLUMN mengisi baris lama menurut urutan fisik; tata ulang menurut
-- urutan lama (created_at, id). Nilai 1..n tidak bentrok dengan sequence yang sudah di n.
UPDATE "tiket_entri" AS e
SET "urutan" = b.rn
FROM (SELECT "id", row_number() OVER (ORDER BY "created_at", "id") AS rn FROM "tiket_entri") AS b
WHERE e."id" = b."id";

-- AlterTable: nullable dulu supaya baris lama bisa di-backfill.
ALTER TABLE "tiket_lampiran" ADD COLUMN     "urutan" SMALLINT;

-- Urutan unggah asli lampiran lama tidak tercatat; pakai urutan lama (created_at, id).
UPDATE "tiket_lampiran" AS l
SET "urutan" = b.rn
FROM (
  SELECT "id", row_number() OVER (PARTITION BY "entri_id" ORDER BY "created_at", "id") - 1 AS rn
  FROM "tiket_lampiran"
) AS b
WHERE l."id" = b."id";

ALTER TABLE "tiket_lampiran" ALTER COLUMN "urutan" SET NOT NULL;

-- Paling banyak 3 lampiran per pesan (BATAS_LAMPIRAN.jumlahMaks).
ALTER TABLE "tiket_lampiran" ADD CONSTRAINT "tiket_lampiran_urutan"
  CHECK ("urutan" BETWEEN 0 AND 2);

-- CreateIndex
CREATE INDEX "tiket_entri_tiket_id_urutan_idx" ON "tiket_entri"("tiket_id", "urutan");

-- CreateIndex
CREATE UNIQUE INDEX "tiket_lampiran_entri_id_urutan_key" ON "tiket_lampiran"("entri_id", "urutan");
