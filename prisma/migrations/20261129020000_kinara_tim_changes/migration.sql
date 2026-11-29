-- AlterTable
ALTER TABLE "kinara_tim_keanggotaan" ADD COLUMN "kinara_pegawai_id" TEXT;
ALTER TABLE "kinara_tim_sync_state" ADD COLUMN "cursor_jenis" TEXT NOT NULL DEFAULT 'SNAPSHOT';

-- CreateIndex
CREATE INDEX "kinara_tim_keanggotaan_kinara_pegawai_id_idx" ON "kinara_tim_keanggotaan"("kinara_pegawai_id");
