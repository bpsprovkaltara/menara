-- R2 layanan: laci Permintaan (PERUBAHAN_DATA, SALINAN_SK), status akhir permintaan,
-- dan tautan permintaan ke konsultasi asal (spec §7.1 R2).
-- Hanya CREATE / ADD. Nilai enum baru tidak dipakai sebagai nilai enum di migrasi
-- ini: setiap CHECK membandingkan `::text`.

-- CreateEnum
CREATE TYPE "JenisPermintaan" AS ENUM ('PERUBAHAN_DATA', 'SALINAN_SK');

-- CreateEnum
CREATE TYPE "KategoriPerubahanData" AS ENUM ('PRESENSI', 'DATA_KEPEGAWAIAN');

-- AlterEnum
ALTER TYPE "LaciTiket" ADD VALUE 'PERMINTAAN';

-- AlterEnum
ALTER TYPE "StatusTiket" ADD VALUE 'DIKABULKAN';
ALTER TYPE "StatusTiket" ADD VALUE 'DITOLAK';
ALTER TYPE "StatusTiket" ADD VALUE 'DITERUSKAN';
ALTER TYPE "StatusTiket" ADD VALUE 'DIBATALKAN';

-- AlterTable
ALTER TABLE "tiket" ADD COLUMN     "asal_tiket_id" TEXT,
ADD COLUMN     "jenis_permintaan" "JenisPermintaan",
ADD COLUMN     "kategori_perubahan_data" "KategoriPerubahanData";

-- CreateIndex
CREATE INDEX "tiket_asal_tiket_id_idx" ON "tiket"("asal_tiket_id");

-- AddForeignKey
ALTER TABLE "tiket" ADD CONSTRAINT "tiket_asal_tiket_id_fkey" FOREIGN KEY ("asal_tiket_id") REFERENCES "tiket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CHECK (spec §7.1 R2; SALINAN_SK masuk R2, keputusan pemilik 2026-10-22).
ALTER TABLE tiket ADD CONSTRAINT tiket_jenis_sesuai_laci
  CHECK ((laci::text = 'PERMINTAAN') = (jenis_permintaan IS NOT NULL));
ALTER TABLE tiket ADD CONSTRAINT tiket_kategori_sesuai_jenis
  CHECK ((jenis_permintaan::text IS NOT DISTINCT FROM 'PERUBAHAN_DATA') = (kategori_perubahan_data IS NOT NULL));
ALTER TABLE tiket ADD CONSTRAINT tiket_status_sesuai_laci
  CHECK ((laci::text = 'KONSULTASI' AND status::text IN ('TERBUKA','SELESAI'))
      OR (laci::text = 'PERMINTAAN' AND status::text IN ('TERBUKA','DIKABULKAN','DITOLAK','DITERUSKAN','DIBATALKAN')));
ALTER TABLE tiket ADD CONSTRAINT tiket_diteruskan_hanya_perubahan_data
  CHECK (status::text <> 'DITERUSKAN' OR jenis_permintaan::text = 'PERUBAHAN_DATA');
ALTER TABLE tiket ADD CONSTRAINT tiket_asal_hanya_permintaan
  CHECK (asal_tiket_id IS NULL OR laci::text = 'PERMINTAAN');
