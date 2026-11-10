CREATE TABLE "abk_name_mapping" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "satker_id" TEXT NOT NULL REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "nama_sumber" TEXT NOT NULL,
  "nama_normal" TEXT NOT NULL,
  "pegawai_id" TEXT NOT NULL REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "alasan" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "abk_name_mapping_nama_nonempty" CHECK (length(trim("nama_normal")) > 0),
  CONSTRAINT "abk_name_mapping_alasan_nonempty" CHECK (length(trim("alasan")) > 0)
);
CREATE UNIQUE INDEX "abk_name_mapping_satker_id_nama_normal_key" ON "abk_name_mapping"("satker_id", "nama_normal");
CREATE INDEX "abk_name_mapping_pegawai_id_idx" ON "abk_name_mapping"("pegawai_id");
