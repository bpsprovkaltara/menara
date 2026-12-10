-- Jenis permintaan baru: permintaan penerbitan SK baru ke SDM (berbeda dari
-- SALINAN_SK, salinan pindaian SK yang sudah ada). Hanya menambah nilai enum;
-- tiket lama tidak berubah. Migrasi sendiri karena nilai enum baru tidak boleh
-- dipakai di transaksi yang sama.
-- AlterEnum
ALTER TYPE "JenisPermintaan" ADD VALUE 'PERMINTAAN_SK';
