-- Canonical PAK anchors and auditable workbook import batches.
-- Legacy component columns remain in place; the new cumulative value is the
-- sole canonical balance for new calculation paths.

-- CreateEnum
CREATE TYPE "BasisAngkaKredit" AS ENUM ('ABSOLUT', 'KONVERSI');

-- CreateEnum
CREATE TYPE "SumberDataPak" AS ENUM ('LEGACY', 'MANUAL', 'EXCEL_IMPORT');

-- CreateTable
CREATE TABLE "pak_import_batch" (
    "id" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_sha256" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "total_rows" INTEGER NOT NULL DEFAULT 0,
    "matched_rows" INTEGER NOT NULL DEFAULT 0,
    "imported_rows" INTEGER NOT NULL DEFAULT 0,
    "skipped_rows" INTEGER NOT NULL DEFAULT 0,
    "error_rows" INTEGER NOT NULL DEFAULT 0,
    "report" JSONB,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "pak_import_batch_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "pak_import_batch_status_check"
      CHECK ("status" IN ('PENDING', 'APPLIED', 'FAILED')),
    CONSTRAINT "pak_import_batch_non_negative_counts_check"
      CHECK (
        "total_rows" >= 0
        AND "matched_rows" >= 0
        AND "imported_rows" >= 0
        AND "skipped_rows" >= 0
        AND "error_rows" >= 0
      )
);

-- ExtendTable
ALTER TABLE "penetapan_pak"
  ADD COLUMN "jenjang_jabatan_id" TEXT,
  ADD COLUMN "ak_fungsional_id" TEXT,
  ADD COLUMN "import_batch_id" TEXT,
  ADD COLUMN "periode_akhir" DATE,
  ADD COLUMN "nilai_ak_kumulatif" DOUBLE PRECISION,
  ADD COLUMN "target_ak_snapshot" DOUBLE PRECISION,
  ADD COLUMN "basis_ak" "BasisAngkaKredit" NOT NULL DEFAULT 'ABSOLUT',
  ADD COLUMN "sumber_data" "SumberDataPak" NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "pegawai_nip_snapshot" TEXT,
  ADD COLUMN "pegawai_nama_snapshot" TEXT,
  ADD COLUMN "jenjang_nama_snapshot" TEXT,
  ADD COLUMN "golongan_kode_snapshot" TEXT,
  ADD COLUMN "koefisien_tahunan_snapshot" DOUBLE PRECISION,
  ADD COLUMN "ak_fungsional_gabungan_snapshot" TEXT,
  ADD COLUMN "source_sheet" TEXT,
  ADD COLUMN "source_row" INTEGER;

-- Backfill legacy anchors. ABSOLUT anchors retain their absolute upper-bound
-- target; converted workbook anchors added later will use nilai_batas_baru.
WITH resolved AS (
  SELECT
    p."id" AS "penetapan_id",
    peg."nip" AS "pegawai_nip",
    peg."nama_lengkap" AS "pegawai_nama",
    peg."jenjang_jabatan_id" AS "jenjang_id",
    jj."nama" AS "jenjang_nama",
    jj."koefisien_tahunan" AS "koefisien_tahunan",
    COALESCE(g."kode", peg."golongan") AS "golongan_kode",
    af."id" AS "ak_fungsional_id",
    af."gabungan" AS "ak_fungsional_gabungan",
    COALESCE(af."batas_atas", g."batas_atas") AS "target_absolut"
  FROM "penetapan_pak" p
  JOIN "pegawai" peg ON peg."id" = p."pegawai_id"
  LEFT JOIN "golongan" g
    ON g."id" = COALESCE(p."golongan_id", peg."golongan_id")
  LEFT JOIN "jenjang_jabatan" jj
    ON jj."id" = peg."jenjang_jabatan_id"
  LEFT JOIN "ak_fungsional" af
    ON LOWER(TRIM(af."jenjang")) = LOWER(TRIM(jj."nama"))
    AND LOWER(TRIM(af."golongan")) = LOWER(TRIM(COALESCE(g."kode", peg."golongan")))
)
UPDATE "penetapan_pak" p
SET
  "jenjang_jabatan_id" = r."jenjang_id",
  "ak_fungsional_id" = r."ak_fungsional_id",
  "periode_akhir" = p."tanggal_pak",
  "nilai_ak_kumulatif" = p."nilai_pak_lama" + p."nilai_ak_integrasi",
  "target_ak_snapshot" = r."target_absolut",
  "basis_ak" = 'ABSOLUT'::"BasisAngkaKredit",
  "sumber_data" = 'LEGACY'::"SumberDataPak",
  "pegawai_nip_snapshot" = r."pegawai_nip",
  "pegawai_nama_snapshot" = r."pegawai_nama",
  "jenjang_nama_snapshot" = r."jenjang_nama",
  "golongan_kode_snapshot" = r."golongan_kode",
  "koefisien_tahunan_snapshot" = r."koefisien_tahunan",
  "ak_fungsional_gabungan_snapshot" = r."ak_fungsional_gabungan"
FROM resolved r
WHERE r."penetapan_id" = p."id";

ALTER TABLE "penetapan_pak"
  ALTER COLUMN "periode_akhir" SET NOT NULL,
  ALTER COLUMN "nilai_ak_kumulatif" SET NOT NULL,
  ALTER COLUMN "pegawai_nip_snapshot" SET NOT NULL,
  ALTER COLUMN "pegawai_nama_snapshot" SET NOT NULL,
  ALTER COLUMN "golongan_kode_snapshot" SET NOT NULL,
  ADD CONSTRAINT "penetapan_pak_canonical_values_check"
    CHECK (
      "nilai_ak_kumulatif" >= 0
      AND ("target_ak_snapshot" IS NULL OR "target_ak_snapshot" >= 0)
      AND (
        "koefisien_tahunan_snapshot" IS NULL
        OR "koefisien_tahunan_snapshot" >= 0
      )
      AND ("source_row" IS NULL OR "source_row" >= 1)
    );

-- CreateIndex
CREATE UNIQUE INDEX "pak_import_batch_file_sha256_key"
  ON "pak_import_batch"("file_sha256");

CREATE INDEX "pak_import_batch_status_created_at_idx"
  ON "pak_import_batch"("status", "created_at");

CREATE UNIQUE INDEX "penetapan_pak_import_source_key"
  ON "penetapan_pak"("import_batch_id", "source_sheet", "source_row");

CREATE INDEX "penetapan_pak_pegawai_id_periode_akhir_idx"
  ON "penetapan_pak"("pegawai_id", "periode_akhir");

CREATE INDEX "penetapan_pak_jenjang_jabatan_id_idx"
  ON "penetapan_pak"("jenjang_jabatan_id");

CREATE INDEX "penetapan_pak_ak_fungsional_id_idx"
  ON "penetapan_pak"("ak_fungsional_id");

CREATE INDEX "penetapan_pak_import_batch_id_idx"
  ON "penetapan_pak"("import_batch_id");

-- AddForeignKey
ALTER TABLE "penetapan_pak"
  ADD CONSTRAINT "penetapan_pak_jenjang_jabatan_id_fkey"
  FOREIGN KEY ("jenjang_jabatan_id") REFERENCES "jenjang_jabatan"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "penetapan_pak"
  ADD CONSTRAINT "penetapan_pak_ak_fungsional_id_fkey"
  FOREIGN KEY ("ak_fungsional_id") REFERENCES "ak_fungsional"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "penetapan_pak"
  ADD CONSTRAINT "penetapan_pak_import_batch_id_fkey"
  FOREIGN KEY ("import_batch_id") REFERENCES "pak_import_batch"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
