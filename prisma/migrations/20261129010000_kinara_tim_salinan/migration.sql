-- CreateTable
CREATE TABLE "kinara_tim_keanggotaan" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT,
    "nip" TEXT NOT NULL,
    "is_ketua" BOOLEAN NOT NULL,
    "tanggal_mulai" TIMESTAMP(3) NOT NULL,
    "tanggal_selesai" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "sumber" TEXT NOT NULL,
    "catatan" TEXT,
    "tim_id" TEXT NOT NULL,
    "tim_nama" TEXT NOT NULL,
    "unit_kerja_id" TEXT,
    "unit_kerja_nama" TEXT,
    "periode_nama" TEXT,
    "periode_tahun" INTEGER,
    "dihapus_di_sumber" TIMESTAMP(3),
    "putaran_sinkron" TEXT NOT NULL,
    "disinkron_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kinara_tim_keanggotaan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kinara_tim_sync_state" (
    "id" TEXT NOT NULL,
    "cursor" TEXT,
    "status" TEXT NOT NULL DEFAULT 'IDLE',
    "fencing_token" INTEGER NOT NULL DEFAULT 0,
    "lease_expires_at" TIMESTAMP(3),
    "last_success_at" TIMESTAMP(3),
    "last_failure_at" TIMESTAMP(3),
    "last_failure_message" TEXT,
    "summary" JSONB,

    CONSTRAINT "kinara_tim_sync_state_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "kinara_tim_keanggotaan_pegawai_id_idx" ON "kinara_tim_keanggotaan"("pegawai_id");
CREATE INDEX "kinara_tim_keanggotaan_nip_idx" ON "kinara_tim_keanggotaan"("nip");
CREATE INDEX "kinara_tim_keanggotaan_unit_kerja_id_idx" ON "kinara_tim_keanggotaan"("unit_kerja_id");

-- AddForeignKey
ALTER TABLE "kinara_tim_keanggotaan" ADD CONSTRAINT "kinara_tim_keanggotaan_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "kinara_tim_keanggotaan" ADD CONSTRAINT "kinara_tim_keanggotaan_unit_kerja_id_fkey" FOREIGN KEY ("unit_kerja_id") REFERENCES "unit_kerja"("id") ON DELETE SET NULL ON UPDATE CASCADE;
