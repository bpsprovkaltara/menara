-- Rekomendasi ringan KEPALA untuk kandidat mutasi/tugas belajar. Tanpa
-- workflow status — sekadar penanda "sudah direkomendasikan" untuk tim SDM.
-- Idempotent (IF NOT EXISTS) mengikuti pola migrasi sebelumnya.

-- CreateTable
CREATE TABLE IF NOT EXISTS "rekomendasi_kepala" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "modul" "ModulPoin" NOT NULL,
    "pengusul_id" TEXT NOT NULL,
    "catatan" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "rekomendasi_kepala_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "rekomendasi_kepala_pegawai_id_periode_modul_key"
  ON "rekomendasi_kepala"("pegawai_id", "periode", "modul");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "rekomendasi_kepala_periode_modul_idx"
  ON "rekomendasi_kepala"("periode", "modul");

-- AddForeignKey
ALTER TABLE "rekomendasi_kepala" DROP CONSTRAINT IF EXISTS "rekomendasi_kepala_pegawai_id_fkey";
ALTER TABLE "rekomendasi_kepala"
  ADD CONSTRAINT "rekomendasi_kepala_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rekomendasi_kepala" DROP CONSTRAINT IF EXISTS "rekomendasi_kepala_pengusul_id_fkey";
ALTER TABLE "rekomendasi_kepala"
  ADD CONSTRAINT "rekomendasi_kepala_pengusul_id_fkey"
  FOREIGN KEY ("pengusul_id") REFERENCES "pegawai"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
