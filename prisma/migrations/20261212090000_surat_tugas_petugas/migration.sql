-- Surat tugas spec §5, §8.2–8.3: sisi petugas (nomor, tanggal surat, penandatangan, kunci).
-- Ditulis tangan: hanya kolom dan FK baru.

-- AlterTable
ALTER TABLE "surat_tugas" ADD COLUMN "nomor" VARCHAR(100),
ADD COLUMN "tanggal_surat" DATE,
ADD COLUMN "penandatangan_pegawai_id" TEXT,
ADD COLUMN "penandatangan_sebutan" VARCHAR(10),
ADD COLUMN "penandatangan_nama" VARCHAR(200),
ADD COLUMN "siap_ttd_pada" TIMESTAMP(3);

-- AddForeignKey
ALTER TABLE "surat_tugas" ADD CONSTRAINT "surat_tugas_penandatangan_pegawai_id_fkey" FOREIGN KEY ("penandatangan_pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
