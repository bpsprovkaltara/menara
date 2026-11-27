-- AlterTable
ALTER TABLE "unit_kerja" ADD COLUMN     "jabatan_kabag_umum_id" TEXT;

-- CreateIndex
CREATE INDEX "unit_kerja_jabatan_kabag_umum_id_idx" ON "unit_kerja"("jabatan_kabag_umum_id");

-- AddForeignKey
ALTER TABLE "unit_kerja" ADD CONSTRAINT "unit_kerja_jabatan_kabag_umum_id_fkey" FOREIGN KEY ("jabatan_kabag_umum_id") REFERENCES "jabatan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
