-- Surat tugas spec §5: data 1:1 dengan tiket, orang yang ditugaskan, dan kota penetapan satker.
-- Disunting tangan: drift indeks mentah dari `migrate diff` sengaja tidak diikutkan.

-- CreateEnum
CREATE TYPE "JenisPenerimaSuratTugas" AS ENUM ('PEGAWAI', 'MITRA');

-- AlterTable
ALTER TABLE "unit_kerja" ADD COLUMN "kota_penetapan" VARCHAR(100);

-- CreateTable
CREATE TABLE "surat_tugas" (
    "tiket_id" TEXT NOT NULL,
    "kegiatan" VARCHAR(300) NOT NULL,
    "lokasi" VARCHAR(300) NOT NULL,
    "tanggal_mulai" DATE NOT NULL,
    "tanggal_selesai" DATE NOT NULL,
    "untuk" VARCHAR(2000) NOT NULL,
    "rujukan_pengirim" VARCHAR(300),
    "rujukan_nomor" VARCHAR(150),
    "rujukan_tanggal" DATE,
    "menimbang" VARCHAR(2000) NOT NULL,
    "mengingat" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "surat_tugas_pkey" PRIMARY KEY ("tiket_id")
);

-- CreateTable
CREATE TABLE "surat_tugas_penerima" (
    "id" TEXT NOT NULL,
    "tiket_id" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL,
    "jenis" "JenisPenerimaSuratTugas" NOT NULL,
    "pegawai_id" TEXT,
    "nama" VARCHAR(200) NOT NULL,
    "nomor_induk" VARCHAR(30),
    "golongan" VARCHAR(10),
    "jabatan" VARCHAR(300) NOT NULL,

    CONSTRAINT "surat_tugas_penerima_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "surat_tugas_penerima_pegawai_id_idx" ON "surat_tugas_penerima"("pegawai_id");

-- CreateIndex
CREATE UNIQUE INDEX "surat_tugas_penerima_tiket_id_urutan_key" ON "surat_tugas_penerima"("tiket_id", "urutan");

-- AddForeignKey
ALTER TABLE "surat_tugas" ADD CONSTRAINT "surat_tugas_tiket_id_fkey" FOREIGN KEY ("tiket_id") REFERENCES "tiket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surat_tugas_penerima" ADD CONSTRAINT "surat_tugas_penerima_tiket_id_fkey" FOREIGN KEY ("tiket_id") REFERENCES "surat_tugas"("tiket_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surat_tugas_penerima" ADD CONSTRAINT "surat_tugas_penerima_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
