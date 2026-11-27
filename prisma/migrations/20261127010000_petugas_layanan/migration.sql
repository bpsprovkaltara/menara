CREATE TABLE "petugas_layanan" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "satker_id" TEXT NOT NULL REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "pegawai_id" TEXT NOT NULL REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "tanggal_mulai" DATE NOT NULL,
  "tanggal_selesai" DATE,
  "ditetapkan_oleh_id" TEXT REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "ditetapkan_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "petugas_layanan_masa_valid" CHECK ("tanggal_selesai" IS NULL OR "tanggal_selesai" > "tanggal_mulai")
);
CREATE INDEX "petugas_layanan_satker_id_idx" ON "petugas_layanan"("satker_id");
CREATE INDEX "petugas_layanan_pegawai_id_idx" ON "petugas_layanan"("pegawai_id");
