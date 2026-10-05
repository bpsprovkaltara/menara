ALTER TABLE "tim_kerja" ADD COLUMN "jabatan_ketua_id" TEXT;

ALTER TABLE "tim_kerja" ADD CONSTRAINT "tim_kerja_jabatan_ketua_id_fkey"
  FOREIGN KEY ("jabatan_ketua_id") REFERENCES "jabatan"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "tim_kerja_jabatan_ketua_id_idx" ON "tim_kerja"("jabatan_ketua_id");
