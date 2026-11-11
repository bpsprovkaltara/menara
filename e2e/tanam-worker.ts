/**
 * Menanam dua akun worker dari akun admin untuk E2E isolasi.
 * Peran ADMIN, PEGAWAI, dan KEPALA; profil aktif awal ADMIN.
 * Bukan bagian seed dev: hanya DB E2E run ini.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { AdminRole, AppRole, PrismaClient } from "../src/generated/prisma/client";
import { BunPasswordHasher } from "../src/infrastructure/auth/BunPasswordHasher";
import { AKUN_UJI, TEST_PASSWORD, akunWorker } from "../prisma/akun-uji";

const PERAN = [AppRole.ADMIN, AppRole.PEGAWAI, AppRole.KEPALA] as const;

function pastikanTargetUji(databaseUrl: string) {
  const url = new URL(databaseUrl);
  const nama = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.searchParams.has("host") ||
    !/^[a-z0-9_]+_test$/.test(nama)
  ) {
    throw new Error("Akun worker hanya ditanam di Postgres lokal bernama *_test");
  }
}

export async function tanamAkunWorker(databaseUrl: string, runId: string): Promise<void> {
  pastikanTargetUji(databaseUrl);
  const dasar = AKUN_UJI.find((akun) => akun.email === "admin@test.local");
  if (!dasar) throw new Error("Akun admin uji tidak ada");
  const password = await new BunPasswordHasher().hash(TEST_PASSWORD);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  try {
    for (const worker of ["a", "b"]) {
      const akun = akunWorker(dasar, { runId, worker });
      await prisma.user.deleteMany({ where: { email: akun.email } });
      await prisma.user.create({
        data: {
          id: akun.id,
          email: akun.email,
          name: akun.nama,
          password,
          isActive: true,
          activeRole: AppRole.ADMIN,
          legacyRole: AdminRole.HR_VIEWER,
          roles: { create: PERAN.map((role) => ({ role })) },
        },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

/** Akun standar tanpa pegawai demo, untuk perjalanan impor dari referensi saja. */
export async function tanamAkunImpor(databaseUrl: string): Promise<void> {
  pastikanTargetUji(databaseUrl);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const password = await new BunPasswordHasher().hash(TEST_PASSWORD);
  const legacy = { SUPER_ADMIN: AdminRole.SUPER_ADMIN, ADMIN: AdminRole.HR_VIEWER, KEPALA: AdminRole.HR_VIEWER, PEGAWAI: AdminRole.EMPLOYEE } as const;
  try {
    for (const akun of AKUN_UJI) {
      await prisma.user.create({
        data: {
          id: akun.id, email: akun.email, name: akun.nama, password,
          isActive: akun.aktif, activeRole: AppRole[akun.peran], legacyRole: legacy[akun.peran],
          roles: { create: { role: AppRole[akun.peran] } },
        },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL ?? process.env.E2E_DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL wajib untuk menanam akun uji");
  if (process.argv.includes("--reference-only")) await tanamAkunImpor(url);
  else {
    const runId = process.env.TEST_RUN_ID;
    if (!runId) throw new Error("TEST_RUN_ID wajib untuk menanam akun worker");
    await tanamAkunWorker(url, runId);
  }
}
