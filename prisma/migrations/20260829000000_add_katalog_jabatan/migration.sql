-- Katalog jabatan kanonis.
--
-- Sebelum ini nama jabatan hidup sebagai teks bebas di dua tempat yang tidak
-- saling kenal: `pegawai.jabatan` (menempelkan sufiks unit — "Statistisi Ahli
-- Pertama BPS Kabupaten/Kota" — padahal unitnya sudah ada di `unit_kerja_id`,
-- dan sufiks itu bahkan tidak menyebut kabupaten mana) dan
-- `formasi_jabatan.nama_jabatan` (nama yang sama berulang di tiap satker tanpa
-- relasi apa pun). Akibatnya memetakan pegawai ke kursi berarti membandingkan
-- dua teks bebas, dan tiga importer menurunkan jenis/jenjang dengan aturan
-- yang berbeda-beda.
--
-- Migrasi ini HANYA menambah. Kolom lama tidak disentuh dan kedua kolom
-- `jabatan_id` masih nullable, jadi tidak ada perilaku yang berubah sampai
-- skrip backfill dijalankan.
CREATE TABLE "jabatan" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "jenis_jabatan" "JenisJabatan" NOT NULL,
    "jenjang_jabatan_id" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jabatan_pkey" PRIMARY KEY ("id")
);

-- Ejaan alternatif yang menunjuk satu jabatan kanonis. Disimpan sudah
-- dinormalkan (spasi dilipat, huruf kecil) supaya resolusi jadi lookup peta.
CREATE TABLE "jabatan_alias" (
    "id" TEXT NOT NULL,
    "jabatan_id" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    "sumber" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jabatan_alias_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "jabatan_nama_key" ON "jabatan"("nama");
CREATE INDEX "jabatan_jenis_jabatan_idx" ON "jabatan"("jenis_jabatan");
CREATE UNIQUE INDEX "jabatan_alias_alias_key" ON "jabatan_alias"("alias");
CREATE INDEX "jabatan_alias_jabatan_id_idx" ON "jabatan_alias"("jabatan_id");

ALTER TABLE "jabatan" ADD CONSTRAINT "jabatan_jenjang_jabatan_id_fkey" FOREIGN KEY ("jenjang_jabatan_id") REFERENCES "jenjang_jabatan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Alias tidak punya makna tanpa jabatannya, jadi CASCADE di sini benar —
-- berbeda dari FK ke `jabatan` di bawah, yang justru harus menahan penghapusan.
ALTER TABLE "jabatan_alias" ADD CONSTRAINT "jabatan_alias_jabatan_id_fkey" FOREIGN KEY ("jabatan_id") REFERENCES "jabatan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Nullable selama transisi; dijadikan NOT NULL di migrasi berikutnya setelah
-- backfill terbukti memetakan seluruh baris.
ALTER TABLE "formasi_jabatan" ADD COLUMN "jabatan_id" TEXT;

-- Nullable PERMANEN. Sebagian roster hanya menuliskan "Staf …" atau
-- "Fungsional Umum …" pada kolom jabatan — itu keterangan kosong, bukan nama
-- jabatan. 35 dari 38 orang seperti itu ternyata punya jabatan nyata di
-- workbook ABK, jadi menebaknya dari teks justru menutupi keadaan sebenarnya.
ALTER TABLE "pegawai" ADD COLUMN "jabatan_id" TEXT;

CREATE INDEX "formasi_jabatan_jabatan_id_idx" ON "formasi_jabatan"("jabatan_id");
CREATE INDEX "pegawai_jabatan_id_idx" ON "pegawai"("jabatan_id");

-- RESTRICT, bukan CASCADE: menghapus baris katalog tidak boleh menyeret
-- formasi atau pegawai. Menonaktifkan jabatan yang masih dipakai ditolak di
-- use case dengan pesan yang menyebut pemakainya.
ALTER TABLE "formasi_jabatan" ADD CONSTRAINT "formasi_jabatan_jabatan_id_fkey" FOREIGN KEY ("jabatan_id") REFERENCES "jabatan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_jabatan_id_fkey" FOREIGN KEY ("jabatan_id") REFERENCES "jabatan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
