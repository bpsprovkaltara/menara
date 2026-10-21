-- CreateTable
CREATE TABLE "tiket_lampiran" (
    "id" TEXT NOT NULL,
    "entri_id" TEXT NOT NULL,
    "tiket_id" TEXT NOT NULL,
    "nama_tampil" VARCHAR(120) NOT NULL,
    "mime_type" VARCHAR(40) NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "sha256" VARCHAR(64) NOT NULL,
    "isi" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tiket_lampiran_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tiket_lampiran_entri_id_idx" ON "tiket_lampiran"("entri_id");

-- CreateIndex
CREATE INDEX "tiket_lampiran_tiket_id_idx" ON "tiket_lampiran"("tiket_id");

-- CreateIndex
CREATE UNIQUE INDEX "tiket_entri_id_tiket_id_key" ON "tiket_entri"("id", "tiket_id");

-- AddForeignKey
ALTER TABLE "tiket_lampiran" ADD CONSTRAINT "tiket_lampiran_entri_id_tiket_id_fkey" FOREIGN KEY ("entri_id", "tiket_id") REFERENCES "tiket_entri"("id", "tiket_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tiket_lampiran" ADD CONSTRAINT "tiket_lampiran_tiket_id_fkey" FOREIGN KEY ("tiket_id") REFERENCES "tiket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Invarian yang tidak bisa dinyatakan Prisma (spec lampiran §3)
-- CheckConstraint
ALTER TABLE "tiket_lampiran" ADD CONSTRAINT "tiket_lampiran_ukuran"
  CHECK (ukuran BETWEEN 1 AND 5242880 AND octet_length(isi) = ukuran);

-- CheckConstraint
ALTER TABLE "tiket_lampiran" ADD CONSTRAINT "tiket_lampiran_mime_type"
  CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png'));

-- PESAN boleh tanpa teks bila berlampiran (spec lampiran §2). Keberadaan
-- lampiran ditegakkan use case dalam transaksi yang sama, bukan CHECK.
-- CheckConstraint
ALTER TABLE "tiket_entri" DROP CONSTRAINT "tiket_entri_bentuk";
ALTER TABLE "tiket_entri" ADD CONSTRAINT "tiket_entri_bentuk"
  CHECK ((jenis::text = 'PESAN' AND status_baru IS NULL)
      OR (jenis::text = 'PERUBAHAN_STATUS' AND status_baru IS NOT NULL));
