-- CreateEnum
CREATE TYPE "LaciTiket" AS ENUM ('KONSULTASI');

-- CreateEnum
CREATE TYPE "StatusTiket" AS ENUM ('TERBUKA', 'SELESAI');

-- CreateEnum
CREATE TYPE "JalurTiket" AS ENUM ('SATKER', 'PROVINSI');

-- CreateEnum
CREATE TYPE "JenisEntriTiket" AS ENUM ('PESAN', 'PERUBAHAN_STATUS');

-- CreateTable
CREATE TABLE "tiket" (
    "id" TEXT NOT NULL,
    "laci" "LaciTiket" NOT NULL,
    "judul" VARCHAR(150) NOT NULL,
    "pemilik_pegawai_id" TEXT NOT NULL,
    "dibuat_oleh_pegawai_id" TEXT NOT NULL,
    "satker_id" TEXT NOT NULL,
    "jalur" "JalurTiket" NOT NULL,
    "dikecualikan_pegawai_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "StatusTiket" NOT NULL DEFAULT 'TERBUKA',
    "menunggu_petugas_sejak" TIMESTAMP(3),
    "aktivitas_pemilik_terakhir" TIMESTAMP(3) NOT NULL,
    "aktivitas_petugas_terakhir" TIMESTAMP(3),
    "ditutup_pada" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tiket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tiket_entri" (
    "id" TEXT NOT NULL,
    "tiket_id" TEXT NOT NULL,
    "pengirim_pegawai_id" TEXT NOT NULL,
    "jenis" "JenisEntriTiket" NOT NULL,
    "isi" VARCHAR(5000),
    "status_lama" "StatusTiket",
    "status_baru" "StatusTiket",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tiket_entri_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tiket_bacaan" (
    "tiket_id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "terakhir_dibaca_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tiket_bacaan_pkey" PRIMARY KEY ("tiket_id","pegawai_id")
);

-- CreateIndex
CREATE INDEX "tiket_pemilik_pegawai_id_status_idx" ON "tiket"("pemilik_pegawai_id", "status");

-- CreateIndex
CREATE INDEX "tiket_satker_id_jalur_status_menunggu_petugas_sejak_idx" ON "tiket"("satker_id", "jalur", "status", "menunggu_petugas_sejak");

-- CreateIndex
CREATE INDEX "tiket_entri_tiket_id_created_at_idx" ON "tiket_entri"("tiket_id", "created_at");

-- CreateIndex
CREATE INDEX "tiket_bacaan_pegawai_id_idx" ON "tiket_bacaan"("pegawai_id");

-- AddForeignKey
ALTER TABLE "tiket" ADD CONSTRAINT "tiket_pemilik_pegawai_id_fkey" FOREIGN KEY ("pemilik_pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tiket" ADD CONSTRAINT "tiket_dibuat_oleh_pegawai_id_fkey" FOREIGN KEY ("dibuat_oleh_pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tiket" ADD CONSTRAINT "tiket_satker_id_fkey" FOREIGN KEY ("satker_id") REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tiket_entri" ADD CONSTRAINT "tiket_entri_tiket_id_fkey" FOREIGN KEY ("tiket_id") REFERENCES "tiket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tiket_entri" ADD CONSTRAINT "tiket_entri_pengirim_pegawai_id_fkey" FOREIGN KEY ("pengirim_pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tiket_bacaan" ADD CONSTRAINT "tiket_bacaan_tiket_id_fkey" FOREIGN KEY ("tiket_id") REFERENCES "tiket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tiket_bacaan" ADD CONSTRAINT "tiket_bacaan_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Invarian yang tidak bisa dinyatakan Prisma (reviu independen R1)
-- CheckConstraint
ALTER TABLE "tiket" ADD CONSTRAINT "tiket_ditutup_sesuai_status"
  CHECK ((status::text = 'TERBUKA') = (ditutup_pada IS NULL));

-- CheckConstraint
ALTER TABLE "tiket_entri" ADD CONSTRAINT "tiket_entri_bentuk"
  CHECK ((jenis::text = 'PESAN' AND isi IS NOT NULL AND status_baru IS NULL)
      OR (jenis::text = 'PERUBAHAN_STATUS' AND status_baru IS NOT NULL));
