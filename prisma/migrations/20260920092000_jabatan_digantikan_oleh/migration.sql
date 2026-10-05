-- Tautan nomenklatur pengganti. Banyak-ke-satu: beberapa nama lama boleh
-- menunjuk satu nama baru (kasus peleburan nomenklatur jabatan pelaksana).
ALTER TABLE "jabatan" ADD COLUMN "digantikan_oleh_id" TEXT;

ALTER TABLE "jabatan" ADD CONSTRAINT "jabatan_digantikan_oleh_id_fkey"
  FOREIGN KEY ("digantikan_oleh_id") REFERENCES "jabatan"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "jabatan_digantikan_oleh_id_idx" ON "jabatan"("digantikan_oleh_id");
