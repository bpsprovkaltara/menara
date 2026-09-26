-- Fondasi Bagian 2 (G9): satu baris rekomendasi per kepala. Baris lama tetap
-- sah karena setiap baris sudah punya pengusul.
DROP INDEX IF EXISTS "rekomendasi_kepala_pegawai_id_periode_modul_key";

CREATE UNIQUE INDEX "rekomendasi_kepala_pegawai_id_periode_modul_pengusul_id_key"
  ON "rekomendasi_kepala"("pegawai_id", "periode", "modul", "pengusul_id");
