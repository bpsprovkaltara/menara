-- Stage 5 — realisasi rencana penugasan. Aditif: dua kolom nullable, tidak
-- ada perubahan/penghapusan pada kolom yang sudah ada.
--
-- `realisasi_pada` non-null menandai rencana sudah dijalankan (idempotency
-- guard di use case: tolak realisasi kedua). `realisasi_penugasan_id`
-- menunjuk baris `penugasan_jabatan` baru; null untuk rencana KELUAR (tidak
-- ada penugasan baru yang dibuat) dan untuk rencana yang belum direalisasi.
ALTER TABLE "rencana_penugasan"
  ADD COLUMN "realisasi_pada" TIMESTAMP(3),
  ADD COLUMN "realisasi_penugasan_id" TEXT;

-- onDelete: SetNull — penghapusan penugasan historis tidak boleh mengunci
-- (RESTRICT) baris rencana yang sudah lama terealisasi.
ALTER TABLE "rencana_penugasan"
  ADD CONSTRAINT "rencana_penugasan_realisasi_penugasan_id_fkey"
  FOREIGN KEY ("realisasi_penugasan_id") REFERENCES "penugasan_jabatan"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "rencana_penugasan_realisasi_penugasan_id_idx"
  ON "rencana_penugasan"("realisasi_penugasan_id");
