-- CreateEnum
CREATE TYPE "SumberAk" AS ENUM ('SKP', 'MANUAL', 'KOREKSI');

-- CreateTable
CREATE TABLE "ak_bulanan" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "tahun" INTEGER NOT NULL,
    "bulan" INTEGER NOT NULL,
    "predikat_skp_id" TEXT,
    "ak_manual" DOUBLE PRECISION,
    "ak_final" DOUBLE PRECISION NOT NULL,
    "sumber_ak" "SumberAk" NOT NULL,
    "catatan" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ak_bulanan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ak_bulanan_pegawai_id_idx" ON "ak_bulanan"("pegawai_id");

-- CreateIndex
CREATE UNIQUE INDEX "ak_bulanan_pegawai_id_tahun_bulan_key" ON "ak_bulanan"("pegawai_id", "tahun", "bulan");

-- AddForeignKey
ALTER TABLE "ak_bulanan" ADD CONSTRAINT "ak_bulanan_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ak_bulanan" ADD CONSTRAINT "ak_bulanan_predikat_skp_id_fkey" FOREIGN KEY ("predikat_skp_id") REFERENCES "predikat_skp"("id") ON DELETE SET NULL ON UPDATE CASCADE;
