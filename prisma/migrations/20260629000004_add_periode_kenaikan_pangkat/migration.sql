-- CreateTable
CREATE TABLE "periode_kenaikan_pangkat" (
    "id" TEXT NOT NULL,
    "tahun" INTEGER NOT NULL,
    "nama" TEXT NOT NULL,
    "tanggal_efektif" DATE NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "catatan" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "periode_kenaikan_pangkat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "periode_kenaikan_pangkat_tahun_tanggal_efektif_key" ON "periode_kenaikan_pangkat"("tahun", "tanggal_efektif");

-- CreateIndex
CREATE INDEX "periode_kenaikan_pangkat_tanggal_efektif_idx" ON "periode_kenaikan_pangkat"("tanggal_efektif");
