-- CreateTable
CREATE TABLE "periode_perencanaan" (
    "id" TEXT NOT NULL,
    "tahun" INTEGER NOT NULL,
    "semester" INTEGER NOT NULL,
    "tanggal_mulai" DATE NOT NULL,
    "tanggal_selesai" DATE NOT NULL,
    "finalisasi_pada" TIMESTAMP(3),
    "finalisasi_oleh_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "periode_perencanaan_pkey" PRIMARY KEY ("id")
);

-- Semesteran: hanya dua periode per tahun.
ALTER TABLE "periode_perencanaan" ADD CONSTRAINT "periode_semester_valid" CHECK ("semester" IN (1, 2));

-- CreateIndex
CREATE UNIQUE INDEX "periode_perencanaan_tahun_semester_key" ON "periode_perencanaan"("tahun", "semester");

-- CreateIndex
CREATE INDEX "periode_perencanaan_finalisasi_pada_idx" ON "periode_perencanaan"("finalisasi_pada");

-- AddForeignKey
ALTER TABLE "periode_perencanaan" ADD CONSTRAINT "periode_perencanaan_finalisasi_oleh_id_fkey" FOREIGN KEY ("finalisasi_oleh_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable — nullable murni: baris rencana lama (sebelum konsep periode
-- ada) permanen periode_id NULL dan dikecualikan dari guard "periode sudah
-- final" di use case. Baris baru wajib mengisi ini, ditegakkan di
-- CreateRencanaPenugasan — migrasi ini murni aditif, tanpa backfill.
ALTER TABLE "rencana_penugasan" ADD COLUMN "periode_id" TEXT;

-- CreateIndex
CREATE INDEX "rencana_penugasan_periode_id_idx" ON "rencana_penugasan"("periode_id");

-- AddForeignKey
ALTER TABLE "rencana_penugasan" ADD CONSTRAINT "rencana_penugasan_periode_id_fkey" FOREIGN KEY ("periode_id") REFERENCES "periode_perencanaan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
