-- Surat tugas spec §4: status generik DIPROSES untuk semua permintaan.
-- Migrasi sendiri: nilai enum baru tidak boleh dipakai di transaksi yang sama.

-- AlterEnum
ALTER TYPE "StatusTiket" ADD VALUE 'DIPROSES';
