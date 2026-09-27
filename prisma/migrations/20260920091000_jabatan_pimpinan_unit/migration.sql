-- Penanda jabatan pimpinan unit (satker dan sub-unit). Berdampingan dengan
-- kepala_satker, yang masih dipakai penurunan kursi kepala di Peta Jabatan.
ALTER TABLE "jabatan" ADD COLUMN "pimpinan_unit" BOOLEAN NOT NULL DEFAULT false;

UPDATE "jabatan" SET "pimpinan_unit" = true
  WHERE "nama" IN (
    'Kepala BPS Provinsi',
    'Kepala BPS Kabupaten Kota',
    'Kepala Bagian Umum',
    'Kepala Subbagian Umum'
  );
