-- CreateEnum
CREATE TYPE "StatusPesanWa" AS ENUM ('MENUNGGU', 'DITERIMA', 'TERKIRIM', 'GAGAL', 'KEDALUWARSA', 'DIGANTI');

-- CreateTable
CREATE TABLE "pesan_wa_tiket" (
    "id" TEXT NOT NULL,
    "tiket_id" TEXT NOT NULL,
    "status_tiket" "StatusTiket",
    "status" "StatusPesanWa" NOT NULL DEFAULT 'MENUNGGU',
    "alasan" VARCHAR(60),
    "notifikasi_id" TEXT,
    "percobaan" INTEGER NOT NULL DEFAULT 0,
    "coba_lagi_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pesan_wa_tiket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pesan_wa_tiket_notifikasi_id_key" ON "pesan_wa_tiket"("notifikasi_id");

-- CreateIndex
CREATE INDEX "pesan_wa_tiket_status_coba_lagi_pada_idx" ON "pesan_wa_tiket"("status", "coba_lagi_pada");

-- CreateIndex
CREATE INDEX "pesan_wa_tiket_tiket_id_idx" ON "pesan_wa_tiket"("tiket_id");

-- AddForeignKey
ALTER TABLE "pesan_wa_tiket" ADD CONSTRAINT "pesan_wa_tiket_tiket_id_fkey" FOREIGN KEY ("tiket_id") REFERENCES "tiket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
