-- CreateEnum
CREATE TYPE "JenisRencana" AS ENUM ('PROMOSI', 'MUTASI', 'PEGAWAI_BARU', 'KELUAR');

-- CreateTable
CREATE TABLE "rencana_penugasan" (
    "id" TEXT NOT NULL,
    "tahun" INTEGER NOT NULL,
    "jenis" "JenisRencana" NOT NULL,
    "pegawai_id" TEXT,
    "formasi_jabatan_id" TEXT,
    "tanggal_efektif" DATE,
    "jumlah" INTEGER NOT NULL DEFAULT 1,
    "catatan" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "rencana_penugasan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rencana_penugasan_tahun_idx" ON "rencana_penugasan"("tahun");

-- CreateIndex
CREATE INDEX "rencana_penugasan_formasi_jabatan_id_idx" ON "rencana_penugasan"("formasi_jabatan_id");

-- CreateIndex
CREATE INDEX "rencana_penugasan_pegawai_id_idx" ON "rencana_penugasan"("pegawai_id");

-- AddForeignKey
ALTER TABLE "rencana_penugasan" ADD CONSTRAINT "rencana_penugasan_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rencana_penugasan" ADD CONSTRAINT "rencana_penugasan_formasi_jabatan_id_fkey" FOREIGN KEY ("formasi_jabatan_id") REFERENCES "formasi_jabatan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rencana_penugasan" ADD CONSTRAINT "rencana_penugasan_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Bentuk kolom per jenis rencana. `jenis` adalah label, bukan kontrak bisnis
-- ("PROMOSI harus satker sama" TIDAK ditegakkan di sini) — CHECK ini hanya
-- menjamin kolom mana yang boleh/harus null per jenis.
ALTER TABLE rencana_penugasan ADD CONSTRAINT rencana_bentuk_kolom CHECK (
     (jenis IN ('PROMOSI','MUTASI') AND pegawai_id IS NOT NULL AND formasi_jabatan_id IS NOT NULL AND jumlah = 1)
  OR (jenis = 'PEGAWAI_BARU'        AND pegawai_id IS NULL     AND formasi_jabatan_id IS NOT NULL AND jumlah >= 1)
  OR (jenis = 'KELUAR'              AND pegawai_id IS NOT NULL AND formasi_jabatan_id IS NULL     AND jumlah = 1)
);

-- Unik per (pegawai, formasi, tahun) untuk PROMOSI/MUTASI — mencegah baris
-- duplikat persis, tapi TIDAK mencegah dua baris berurutan untuk pegawai yang
-- sama di tahun yang sama menuju formasi berbeda (kasus gabungan naik
-- jenjang + pindah, Keputusan 4).
CREATE UNIQUE INDEX rencana_pergerakan_uniq ON rencana_penugasan (pegawai_id, formasi_jabatan_id, tahun)
  WHERE deleted_at IS NULL AND pegawai_id IS NOT NULL AND formasi_jabatan_id IS NOT NULL;

-- Unik per (formasi, tahun) untuk PEGAWAI_BARU — satu rencana pengadaan per
-- formasi per tahun (jumlah menampung berapa banyak yang direncanakan).
CREATE UNIQUE INDEX rencana_slot_uniq ON rencana_penugasan (formasi_jabatan_id, tahun)
  WHERE deleted_at IS NULL AND pegawai_id IS NULL;

-- Unik per (pegawai, tahun) untuk KELUAR — satu pegawai hanya bisa punya satu
-- rencana keluar per tahun.
CREATE UNIQUE INDEX rencana_keluar_uniq ON rencana_penugasan (pegawai_id, tahun)
  WHERE deleted_at IS NULL AND formasi_jabatan_id IS NULL;
