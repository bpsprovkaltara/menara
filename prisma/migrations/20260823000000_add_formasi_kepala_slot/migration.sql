-- AlterTable — penanda slot kepala satker.
--
-- Menandai formasi mana pada satker ini yang merupakan jabatan kepala satker,
-- sehingga hanya baris itu yang boleh memicu penetapan `kepala_id` dari peta
-- jabatan. Sebelumnya "baris mana yang jabatan kepala" hanya bisa ditebak dari
-- nama jabatan — heuristik yang sama dipakai importer dan rapuh, sementara
-- konsekuensinya adalah scope data role KEPALA.
--
-- Nullable murni dan tanpa backfill: satker yang belum ditandai sekadar belum
-- punya slot, dan penetapan kepala untuknya ditolak use case sampai ditandai.
-- Baris `unit_kerja.kepala_id` yang sudah ada sengaja TIDAK diubah — mencabut
-- akses yang sedang berjalan bukan urusan migrasi skema.
ALTER TABLE "unit_kerja" ADD COLUMN "formasi_kepala_id" TEXT;

-- Satu FK nullable per unit sudah menegakkan "maksimal satu slot kepala per
-- unit"; tidak perlu partial unique index.
--
-- ON DELETE SET NULL hanya menjaga hard delete. Hapus formasi lewat aplikasi
-- bersifat soft (`formasi_jabatan.deleted_at`), jadi konsistensi penanda saat
-- soft delete ditegakkan di DeleteFormasiJabatan, bukan di sini.
ALTER TABLE "unit_kerja" ADD CONSTRAINT "unit_kerja_formasi_kepala_id_fkey" FOREIGN KEY ("formasi_kepala_id") REFERENCES "formasi_jabatan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
