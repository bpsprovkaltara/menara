-- Migrasi data: SkpTahunan (per tahun) → AkBulanan (12 baris/tahun) SEBELUM drop.
-- Wajib di dalam migrasi ini agar `prisma migrate deploy` di produksi (yang
-- menjalankan 001→002 berurutan tanpa script manual) tidak menghapus data SKP.
-- ak_final = koefisien_tahunan/12 × pengali; sumber SKP. INNER JOIN jenjang
-- otomatis melewati pegawai tanpa jenjang (koefisien tak tersedia).
-- Idempoten: ON CONFLICT DO NOTHING (aman bila ak_bulanan sudah terisi).
INSERT INTO "ak_bulanan" (
  "id", "pegawai_id", "tahun", "bulan", "predikat_skp_id",
  "ak_final", "sumber_ak", "created_at", "updated_at"
)
SELECT
  gen_random_uuid(),
  s."pegawai_id",
  s."tahun",
  b.bulan,
  s."predikat_skp_id",
  ROUND((jj."koefisien_tahunan" / 12.0 * p."pengali")::numeric, 4)::double precision,
  'SKP'::"SumberAk",
  now(),
  now()
FROM "skp_tahunan" s
JOIN "pegawai" peg ON peg."id" = s."pegawai_id"
JOIN "jenjang_jabatan" jj ON jj."id" = peg."jenjang_jabatan_id"
JOIN "predikat_skp" p ON p."id" = s."predikat_skp_id"
CROSS JOIN generate_series(1, 12) AS b(bulan)
ON CONFLICT ("pegawai_id", "tahun", "bulan") DO NOTHING;

-- DropForeignKey
ALTER TABLE "skp_tahunan" DROP CONSTRAINT IF EXISTS "skp_tahunan_pegawai_id_fkey";

-- DropForeignKey
ALTER TABLE "skp_tahunan" DROP CONSTRAINT IF EXISTS "skp_tahunan_predikat_skp_id_fkey";

-- DropTable
DROP TABLE "skp_tahunan";
