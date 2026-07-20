// Backfill awal: tulis snapshot seluruh pegawai (belum di-soft-delete)
// ke pegawai_change_log agar konsumen bisa sync dari cursor 0.
// Idempoten: dilewati bila sudah ada entri backfill.
// Pakai: pnpm tsx prisma/backfill-pegawai-changelog.ts
import "dotenv/config";
import { PrismaClient, ChangeAction } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { buildPegawaiSyncPayload } from "../src/core/services/pegawai-change-log";

async function main() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
  const prisma = new PrismaClient({ adapter });

  const existing = await prisma.pegawaiChangeLog.count({
    where: { source: "backfill" },
  });
  if (existing > 0) {
    console.log(`Backfill sudah pernah dijalankan (${existing} entri). Lewati.`);
    await prisma.$disconnect();
    return;
  }

  const pegawai = await prisma.pegawai.findMany({
    where: { deletedAt: null },
    orderBy: { nip: "asc" },
    include: {
      unitKerja: { select: { id: true, code: true, kodeBps: true, name: true } },
    },
  });

  await prisma.pegawaiChangeLog.createMany({
    data: pegawai.map((row) => ({
      pegawaiId: row.id,
      nip: row.nip,
      action: ChangeAction.UPSERT,
      payload: buildPegawaiSyncPayload(row),
      source: "backfill",
    })),
  });

  console.log(`Backfill selesai: ${pegawai.length} pegawai dicatat.`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
