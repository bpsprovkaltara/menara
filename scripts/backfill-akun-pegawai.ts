/**
 * Buat akun `PEGAWAI` bagi pegawai AKTIF/CUTI yang belum pernah punya akun.
 * Idempoten: akun yang sudah ada (termasuk nonaktif/terhapus) hanya dilaporkan.
 * Data pegawai tidak berubah, jadi outbox tidak ditulis.
 *
 *   bun run db:backfill-akun-pegawai            (checkout)
 *   bun prisma/backfill-akun-pegawai.mjs        (container runner)
 */
import { PrismaPg } from "@prisma/adapter-pg";
import type { PasswordHasher } from "@/core/ports/PasswordHasher";
import { BATAS_TRANSAKSI_PEGAWAI_MS, kunciTulisPegawai } from "@/core/services/pegawai-change-log";
import {
  hashKataSandiAcak,
  sediakanAkunPegawai,
  type HasilPenyediaanAkun,
  type PegawaiAkunRef,
} from "@/core/use-cases/pegawai/SediakanAkunPegawai";
import { PrismaClient } from "@/generated/prisma/client";
import { BunPasswordHasher } from "@/infrastructure/auth/BunPasswordHasher";

export async function backfillAkunPegawai(
  prisma: PrismaClient,
  hasher: PasswordHasher
): Promise<HasilPenyediaanAkun> {
  const passwordHash = await hashKataSandiAcak(hasher);
  return prisma.$transaction(
    async (tx) => {
      // Antre dengan impor/CRUD dan backfill lain sebelum membaca.
      await kunciTulisPegawai(tx);
      return sediakanAkunPegawai(tx, { passwordHash, actorId: null, source: "backfill" });
    },
    { timeout: BATAS_TRANSAKSI_PEGAWAI_MS }
  );
}

function cetak(judul: string, pegawai: PegawaiAkunRef[]): void {
  console.log(`${judul}: ${pegawai.length}`);
  // Tanpa nama dan NIP utuh: keluaran bisa tersimpan di log operator.
  for (const { id, nip } of pegawai) console.log(`  /pegawai/${id} (NIP ****${nip.slice(-4)})`);
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL belum diisi.");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const hasil = await backfillAkunPegawai(prisma, new BunPasswordHasher());
    console.log(`Akun PEGAWAI dibuat: ${hasil.dibuat.length}`);
    cetak("Email sudah dipakai akun lain, akun tidak dibuat", hasil.bentrokEmail);
    cetak("Perlu ditinjau, akun nonaktif, terhapus, atau tertaut ke data NIP lama", hasil.perluDitinjau);
  } finally {
    await prisma.$disconnect();
  }
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
