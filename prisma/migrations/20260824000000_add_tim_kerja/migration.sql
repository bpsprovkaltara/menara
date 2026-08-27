-- Modul Tim Kerja: kategori fungsi tim (referensi lintas satker), instance tim
-- per unit kerja, dan keanggotaan berperiode. Tabel baru — aditif, tidak
-- menyentuh tabel lama. Gaya mengikuti 20260803000001_add_rencana_penugasan:
-- CREATE TABLE manual, FOREIGN KEY terpisah dengan ON DELETE RESTRICT ON
-- UPDATE CASCADE, dan partial unique index yang menegakkan invariant
-- soft-delete/aktif. Invariant DB sengaja ditegakkan di sini, bukan lewat
-- @unique di schema — lihat catatan desain di spec §4.2.

-- CreateEnum
CREATE TYPE "PeranTim" AS ENUM ('KETUA', 'WAKIL', 'ANGGOTA');

-- CreateEnum
CREATE TYPE "JenisKeanggotaan" AS ENUM ('PRIMARY', 'SECONDARY');

-- CreateEnum
CREATE TYPE "SumberKeanggotaan" AS ENUM ('MANUAL', 'PENGAJUAN', 'KIPAPP');

-- CreateTable
CREATE TABLE "fungsi_tim" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT,
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "fungsi_tim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tim_kerja" (
    "id" TEXT NOT NULL,
    "unit_kerja_id" TEXT NOT NULL,
    "fungsi_tim_id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT,
    "kode_eksternal" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "tim_kerja_pkey" PRIMARY KEY ("id")
);

-- KeanggotaanTim sengaja tanpa deleted_at: baris tidak pernah dihapus, hanya
-- ditutup dengan tgl_selesai. Id tidak pernah dipakai ulang. Dua sifat inilah
-- yang membuat tabel ini kelak bisa dipakai sebagai sumber outbox tanpa backfill.
-- CreateTable
CREATE TABLE "keanggotaan_tim" (
    "id" TEXT NOT NULL,
    "tim_kerja_id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "peran" "PeranTim" NOT NULL DEFAULT 'ANGGOTA',
    "jenis" "JenisKeanggotaan" NOT NULL DEFAULT 'PRIMARY',
    "sumber" "SumberKeanggotaan" NOT NULL DEFAULT 'MANUAL',
    "tgl_mulai" DATE NOT NULL,
    "tgl_selesai" DATE,
    "keterangan" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "keanggotaan_tim_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tim_kerja_unit_kerja_id_idx" ON "tim_kerja"("unit_kerja_id");

-- CreateIndex
CREATE INDEX "tim_kerja_fungsi_tim_id_idx" ON "tim_kerja"("fungsi_tim_id");

-- CreateIndex
CREATE INDEX "keanggotaan_tim_pegawai_id_idx" ON "keanggotaan_tim"("pegawai_id");

-- CreateIndex
CREATE INDEX "keanggotaan_tim_tim_kerja_id_idx" ON "keanggotaan_tim"("tim_kerja_id");

-- AddForeignKey
ALTER TABLE "tim_kerja" ADD CONSTRAINT "tim_kerja_unit_kerja_id_fkey" FOREIGN KEY ("unit_kerja_id") REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tim_kerja" ADD CONSTRAINT "tim_kerja_fungsi_tim_id_fkey" FOREIGN KEY ("fungsi_tim_id") REFERENCES "fungsi_tim"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "keanggotaan_tim" ADD CONSTRAINT "keanggotaan_tim_tim_kerja_id_fkey" FOREIGN KEY ("tim_kerja_id") REFERENCES "tim_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "keanggotaan_tim" ADD CONSTRAINT "keanggotaan_tim_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Kunci invariant "maksimal satu keanggotaan PRIMARY aktif per pegawai".
-- Juga yang menyerialisasi dua permintaan pindah tim bersamaan: transaksi yang
-- kalah balapan dapat unique violation, bukan data ganda.
-- SECONDARY sengaja tidak dibatasi: satgas boleh lebih dari satu.
CREATE UNIQUE INDEX keanggotaan_tim_primary_aktif_key
  ON keanggotaan_tim (pegawai_id) WHERE tgl_selesai IS NULL AND jenis = 'PRIMARY';

-- Satu pegawai tidak boleh punya dua keanggotaan aktif di tim yang sama,
-- terlepas dari jenisnya.
CREATE UNIQUE INDEX keanggotaan_tim_pegawai_tim_aktif_key
  ON keanggotaan_tim (tim_kerja_id, pegawai_id) WHERE tgl_selesai IS NULL;

-- Maksimal satu ketua aktif per tim.
CREATE UNIQUE INDEX keanggotaan_tim_ketua_aktif_key
  ON keanggotaan_tim (tim_kerja_id) WHERE tgl_selesai IS NULL AND peran = 'KETUA';

-- Satu unit kerja tidak boleh punya dua tim dengan fungsi yang sama.
CREATE UNIQUE INDEX tim_kerja_unit_fungsi_key
  ON tim_kerja (unit_kerja_id, fungsi_tim_id) WHERE deleted_at IS NULL;

-- Kunci eksternal unik bila diisi. Kosong di rilis pertama.
CREATE UNIQUE INDEX tim_kerja_kode_eksternal_key
  ON tim_kerja (kode_eksternal) WHERE kode_eksternal IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX fungsi_tim_kode_key
  ON fungsi_tim (kode) WHERE deleted_at IS NULL;

ALTER TABLE keanggotaan_tim ADD CONSTRAINT keanggotaan_tim_periode_check
  CHECK (tgl_selesai IS NULL OR tgl_selesai >= tgl_mulai);
