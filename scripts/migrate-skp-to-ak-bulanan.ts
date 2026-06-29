// Migrasi data: SkpTahunan (per tahun) → AkBulanan (12 baris per tahun).
// Untuk tiap baris skp_tahunan: buat 12 AkBulanan (bulan 1..12), sumberAk=SKP,
// akFinal = koefisien_tahunan/12 × pengali (koef dari jenjang jabatan pegawai).
// Pegawai tanpa jenjang dilewati + dicatat. Idempoten (upsert by unique key).
//
// Baca skp_tahunan via raw SQL karena model sudah dihapus dari Prisma schema —
// tabelnya masih ada di DB hingga migrasi drop_skp_tahunan diterapkan.
// Pakai: pnpm tsx scripts/migrate-skp-to-ak-bulanan.ts
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

interface SkpRow {
  pegawai_id: string;
  tahun: number;
  pengali: number | null;
  koefisien_tahunan: number | null;
  nama_lengkap: string;
}

async function main() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
  const prisma = new PrismaClient({ adapter });

  const rows = await prisma.$queryRaw<SkpRow[]>`
    SELECT s.pegawai_id,
           s.tahun,
           p.pengali,
           jj.koefisien_tahunan,
           peg.nama_lengkap
    FROM skp_tahunan s
    JOIN predikat_skp p ON p.id = s.predikat_skp_id
    JOIN pegawai peg ON peg.id = s.pegawai_id
    LEFT JOIN jenjang_jabatan jj ON jj.id = peg.jenjang_jabatan_id
  `;

  let converted = 0;
  let skipped = 0;

  for (const row of rows) {
    if (row.koefisien_tahunan == null || row.pengali == null) {
      console.warn(
        `Lewati: ${row.nama_lengkap} (${row.tahun}) — jenjang jabatan / pengali belum diisi.`
      );
      skipped += 1;
      continue;
    }

    const akFinal =
      Math.round((row.koefisien_tahunan / 12) * row.pengali * 1e4) / 1e4;

    for (let bulan = 1; bulan <= 12; bulan++) {
      await prisma.akBulanan.upsert({
        where: {
          pegawaiId_tahun_bulan: {
            pegawaiId: row.pegawai_id,
            tahun: row.tahun,
            bulan,
          },
        },
        create: {
          id: randomUUID(),
          pegawaiId: row.pegawai_id,
          tahun: row.tahun,
          bulan,
          akFinal,
          sumberAk: "SKP",
        },
        update: { akFinal, sumberAk: "SKP" },
      });
    }
    converted += 1;
  }

  console.log(
    `Migrasi selesai: ${converted} baris SKP → ${converted * 12} AkBulanan; ${skipped} dilewati.`
  );
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
