-- Flag jabatan kepala satker. Kursi kepala tiap satker diturunkan dari flag
-- ini, menggantikan penanda per-satker unit_kerja.formasi_kepala_id.
ALTER TABLE "jabatan" ADD COLUMN "kepala_satker" BOOLEAN NOT NULL DEFAULT false;

UPDATE "jabatan" SET "kepala_satker" = true
  WHERE "nama" IN ('Kepala BPS Provinsi', 'Kepala BPS Kabupaten Kota');
