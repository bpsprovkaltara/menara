/**
 * Dua worker berperan ADMIN berpindah profil aktif tanpa saling menimpa.
 * Tes pada worker yang sama mengembalikan profil ke ADMIN dulu.
 */
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { describeRunIf } from "./helpers/bun-compat";
import { PrismaPg } from "@prisma/adapter-pg";
import { AdminRole, AppRole, PrismaClient } from "@/generated/prisma/client";
import { SwitchActiveRole } from "@/core/use-cases/auth/SwitchActiveRole";
import { PrismaUserAccountRepository } from "@/infrastructure/database/repositories/PrismaUserAccountRepository";
import { BunPasswordHasher } from "@/infrastructure/auth/BunPasswordHasher";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { AKUN_UJI, TEST_PASSWORD, akunWorker, type AkunUji } from "../prisma/akun-uji";
import { safeTestDatabaseUrl } from "./helpers/menara-test-db";

const databaseUrl = safeTestDatabaseUrl();
const dasar = AKUN_UJI.find((akun) => akun.email === "admin@test.local")!;
const runId = randomBytes(8).toString("hex");
const workerA = akunWorker(dasar, { runId, worker: "a" });
const workerB = akunWorker(dasar, { runId, worker: "b" });
const bersama = akunWorker(dasar, { runId, worker: "sama" });
const PERAN = [AppRole.ADMIN, AppRole.PEGAWAI, AppRole.KEPALA];

describeRunIf(databaseUrl)("isolasi worker", () => {
  let prisma: PrismaClient;
  let pindah: SwitchActiveRole;

  async function tanam(akun: AkunUji, password: string) {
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

  async function peran(id: string) {
    const baris = await prisma.user.findUniqueOrThrow({ where: { id }, select: { activeRole: true } });
    return baris.activeRole;
  }

  beforeAll(async () => {
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
    pindah = new SwitchActiveRole(new PrismaUserAccountRepository(prisma));
    const password = await new BunPasswordHasher().hash(TEST_PASSWORD);
    for (const akun of [workerA, workerB, bersama]) await tanam(akun, password);
  });

  afterAll(async () => {
    const ids = [workerA.id, workerB.id, bersama.id];
    await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });

  it("bukti negatif: identitas bersama hanya menyisakan perpindahan terakhir", async () => {
    unwrap(await pindah.execute({ userId: bersama.id, requestedRole: AppRole.PEGAWAI }));
    unwrap(await pindah.execute({ userId: bersama.id, requestedRole: AppRole.KEPALA }));
    expect(await peran(bersama.id)).toBe(AppRole.KEPALA);
  });

  it("dua worker paralel mempertahankan perpindahan masing-masing", async () => {
    await Promise.all([
      pindah.execute({ userId: workerA.id, requestedRole: AppRole.PEGAWAI }).then(unwrap),
      pindah.execute({ userId: workerB.id, requestedRole: AppRole.KEPALA }).then(unwrap),
    ]);
    expect(await peran(workerA.id)).toBe(AppRole.PEGAWAI);
    expect(await peran(workerB.id)).toBe(AppRole.KEPALA);
  });

  describe("urutan pada worker yang sama", () => {
    beforeEach(async () => {
      await prisma.user.update({ where: { id: workerA.id }, data: { activeRole: AppRole.ADMIN } });
    });

    it("menetapkan pegawai dari profil awal", async () => {
      expect(await peran(workerA.id)).toBe(AppRole.ADMIN);
      unwrap(await pindah.execute({ userId: workerA.id, requestedRole: AppRole.PEGAWAI }));
      expect(await peran(workerA.id)).toBe(AppRole.PEGAWAI);
    });

    it("menetapkan kepala dari profil awal", async () => {
      expect(await peran(workerA.id)).toBe(AppRole.ADMIN);
      unwrap(await pindah.execute({ userId: workerA.id, requestedRole: AppRole.KEPALA }));
      expect(await peran(workerA.id)).toBe(AppRole.KEPALA);
    });
  });
});
