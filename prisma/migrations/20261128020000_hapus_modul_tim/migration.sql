-- Hapus modul tim lama (ADR 0018, #80). Tanpa pemindahan data; tidak dapat dibalik.
-- Urutan mengikuti FK (anak dulu). Sengaja tanpa CASCADE: dependensi tak terduga
-- (view, FK dari tabel lain) membuat migrasi gagal, bukan menghapus diam-diam.
-- Kolom teks pegawai.jabatan_penugasan tidak disentuh.
DROP TABLE "keanggotaan_tim";
DROP TABLE "tim_jabatan_penugasan";
DROP TABLE "tim_kerja";
DROP TABLE "jabatan_penugasan";
DROP TABLE "fungsi_tim";
DROP TYPE "SumberKeanggotaan";
