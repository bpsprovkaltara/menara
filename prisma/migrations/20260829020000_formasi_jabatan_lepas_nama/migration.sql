-- Lepaskan nama, jenis, dan jenjang dari `formasi_jabatan`.
--
-- Ketiganya adalah sifat JABATAN, bukan sifat kursi di satker tertentu.
-- Menyimpannya per kursi membuat "Statistisi Ahli Pertama" hidup sebagai enam
-- string terpisah di enam satker tanpa hubungan apa pun, dan itulah sebabnya
-- memetakan pegawai ke kursi selama ini berupa membandingkan dua teks bebas.
--
-- Sesudah migrasi ini ketiganya dibaca lewat relasi `jabatan`. Kolomnya
-- sengaja DIHAPUS, bukan disisakan sebagai denormalisasi, supaya tidak ada
-- jalan pulang ke pencocokan teks.
--
-- Prasyarat: `20260829010000_formasi_jabatan_id_wajib` sudah jalan, yang
-- artinya backfill katalog sudah memetakan seluruh baris.
ALTER TABLE "formasi_jabatan" DROP CONSTRAINT IF EXISTS "formasi_jabatan_jenjang_jabatan_id_fkey";
ALTER TABLE "formasi_jabatan" DROP COLUMN "nama_jabatan";
ALTER TABLE "formasi_jabatan" DROP COLUMN "jenis_jabatan";
ALTER TABLE "formasi_jabatan" DROP COLUMN "jenjang_jabatan_id";
