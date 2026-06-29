-- CreateEnum
CREATE TYPE "JenisSkenario" AS ENUM ('FIXED_PREDIKAT', 'CUSTOM_BULANAN', 'MANUAL_AK', 'AKTUAL_PLUS_PROYEKSI');

-- CreateTable
CREATE TABLE "skenario_proyeksi" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "jenis" "JenisSkenario" NOT NULL,
    "tahun_mulai" INTEGER NOT NULL,
    "bulan_mulai" INTEGER NOT NULL,
    "predikat_asumsi_id" TEXT,
    "catatan" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "skenario_proyeksi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "detail_skenario_proyeksi" (
    "id" TEXT NOT NULL,
    "skenario_id" TEXT NOT NULL,
    "tahun" INTEGER NOT NULL,
    "bulan" INTEGER NOT NULL,
    "predikat_skp_id" TEXT,
    "ak_manual" DOUBLE PRECISION,

    CONSTRAINT "detail_skenario_proyeksi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "skenario_proyeksi_pegawai_id_idx" ON "skenario_proyeksi"("pegawai_id");

-- CreateIndex
CREATE UNIQUE INDEX "detail_skenario_proyeksi_skenario_id_tahun_bulan_key" ON "detail_skenario_proyeksi"("skenario_id", "tahun", "bulan");

-- AddForeignKey
ALTER TABLE "skenario_proyeksi" ADD CONSTRAINT "skenario_proyeksi_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skenario_proyeksi" ADD CONSTRAINT "skenario_proyeksi_predikat_asumsi_id_fkey" FOREIGN KEY ("predikat_asumsi_id") REFERENCES "predikat_skp"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detail_skenario_proyeksi" ADD CONSTRAINT "detail_skenario_proyeksi_skenario_id_fkey" FOREIGN KEY ("skenario_id") REFERENCES "skenario_proyeksi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detail_skenario_proyeksi" ADD CONSTRAINT "detail_skenario_proyeksi_predikat_skp_id_fkey" FOREIGN KEY ("predikat_skp_id") REFERENCES "predikat_skp"("id") ON DELETE SET NULL ON UPDATE CASCADE;
