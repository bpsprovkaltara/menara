-- CreateEnum
CREATE TYPE "StatusUsulan" AS ENUM ('DRAFT', 'SIAP_VERIFIKASI', 'SIAP_USUL', 'DIUSULKAN', 'DITOLAK');

-- CreateEnum
CREATE TYPE "StatusDokumen" AS ENUM ('BELUM_LENGKAP', 'LENGKAP');

-- CreateEnum
CREATE TYPE "StatusUjiKompetensi" AS ENUM ('TIDAK_PERLU', 'PERLU', 'LULUS');

-- CreateTable
CREATE TABLE "usulan_kenaikan_pangkat" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "periode_id" TEXT,
    "golongan_awal_id" TEXT,
    "golongan_tujuan_id" TEXT,
    "ak_saat_usul" DOUBLE PRECISION NOT NULL,
    "status_ak" BOOLEAN NOT NULL,
    "status_dokumen" "StatusDokumen" NOT NULL DEFAULT 'BELUM_LENGKAP',
    "status_uji_kompetensi" "StatusUjiKompetensi" NOT NULL DEFAULT 'TIDAK_PERLU',
    "status_usulan" "StatusUsulan" NOT NULL DEFAULT 'DRAFT',
    "catatan_verifikator" TEXT,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usulan_kenaikan_pangkat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "usulan_kenaikan_pangkat_pegawai_id_idx" ON "usulan_kenaikan_pangkat"("pegawai_id");

-- CreateIndex
CREATE INDEX "usulan_kenaikan_pangkat_status_usulan_idx" ON "usulan_kenaikan_pangkat"("status_usulan");

-- AddForeignKey
ALTER TABLE "usulan_kenaikan_pangkat" ADD CONSTRAINT "usulan_kenaikan_pangkat_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usulan_kenaikan_pangkat" ADD CONSTRAINT "usulan_kenaikan_pangkat_periode_id_fkey" FOREIGN KEY ("periode_id") REFERENCES "periode_kenaikan_pangkat"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usulan_kenaikan_pangkat" ADD CONSTRAINT "usulan_kenaikan_pangkat_golongan_awal_id_fkey" FOREIGN KEY ("golongan_awal_id") REFERENCES "golongan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usulan_kenaikan_pangkat" ADD CONSTRAINT "usulan_kenaikan_pangkat_golongan_tujuan_id_fkey" FOREIGN KEY ("golongan_tujuan_id") REFERENCES "golongan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
