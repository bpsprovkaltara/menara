-- Fondasi Bagian 2: kursi dan syarat kepala kini diturunkan dari
-- unit_kerja.jabatan_kepala_id. Flag lama tidak lagi dibaca kode mana pun.
ALTER TABLE "jabatan" DROP COLUMN "kepala_satker";
