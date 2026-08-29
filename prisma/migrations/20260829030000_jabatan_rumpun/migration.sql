-- Rumpun jabatan — nama tanpa jenjang.
--
-- "Statistisi Ahli Pertama", "Statistisi Ahli Muda", dan "Statistisi Terampil"
-- berbagi rumpun "Statistisi". Tanpa kolom ini, melihat struktur pegawai satu
-- satker per bidang keahlian hanya bisa dilakukan dengan memotong string di
-- lapisan tampilan — persis jenis pekerjaan yang seharusnya sudah selesai di
-- model data.
--
-- Bukan nullable: jabatan tanpa jenjang (struktural dan pelaksana) adalah
-- rumpunnya sendiri. Memaksanya NULL justru mengeluarkan mereka dari
-- pengelompokan, padahal "Pengolah Data" memang tidak punya bentuk yang lebih
-- umum.
--
-- Backfill memakai nama apa adanya lebih dulu supaya kolom bisa NOT NULL;
-- nilai final untuk jabatan berjenjang diisi
-- `pnpm db:backfill-katalog-jabatan --apply`, yang memakai satu-satunya
-- penurunan rumpun di `src/shared/utils/jabatan.ts`.
ALTER TABLE "jabatan" ADD COLUMN "rumpun" TEXT;
UPDATE "jabatan" SET "rumpun" = "nama" WHERE "rumpun" IS NULL;
ALTER TABLE "jabatan" ALTER COLUMN "rumpun" SET NOT NULL;

CREATE INDEX "jabatan_rumpun_idx" ON "jabatan"("rumpun");
