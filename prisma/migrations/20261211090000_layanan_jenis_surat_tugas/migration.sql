-- Surat tugas spec §5. Migrasi sendiri: nilai enum baru tidak boleh dipakai di transaksi yang sama.

-- AlterEnum
ALTER TYPE "JenisPermintaan" ADD VALUE 'SURAT_TUGAS';
