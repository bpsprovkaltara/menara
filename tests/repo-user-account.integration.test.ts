import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaUserAccountRepository } from "@/infrastructure/database/repositories/PrismaUserAccountRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

function akhiranUnik(): string {
  return randomUUID().replace(/\D/g, "").padEnd(14, "7").slice(0, 14);
}

describeRunIf(databaseUrlUji)("PrismaUserAccountRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaUserAccountRepository;
  let unitId: string;
  const userIdDibuat: string[] = [];

  /** Seed pegawai langsung lewat Prisma — tanpa changelog, tanpa repo diuji. */
  async function seedPegawai(status: "AKTIF" | "PENSIUN"): Promise<string> {
    const akhiran = akhiranUnik();
    const row = await prisma.pegawai.create({
      data: {
        nip: `2099${akhiran}`,
        namaLengkap: `Pegawai Akun Uji ${akhiran}`,
        email: `${akhiran}@uji.invalid`,
        unitKerjaId: unitId,
        jabatan: "Staf Uji",
        jenisJabatan: "PELAKSANA",
        golongan: "III/a",
        tanggalMasuk: new Date("2020-01-01"),
        status,
      },
      select: { id: true },
    });
    return row.id;
  }

  /**
   * Satu akun live per pegawai (unique parsial users.pegawai_id), jadi tiap
   * akun uji dibuat untuk pegawai segar sendiri kecuali diminta eksplisit.
   */
  async function buatAkun(pegawaiId?: string, peran: "PEGAWAI" | "ADMIN" = "PEGAWAI") {
    const pid = pegawaiId ?? (await seedPegawai("AKTIF"));
    const akhiran = akhiranUnik();
    const email = `akun-${akhiran}@uji.invalid`;
    const id = await repo.createUserAccount({
      email,
      name: `Akun Uji ${akhiran}`,
      passwordHash: `hash-${akhiran}`,
      pegawaiId: pid,
      roles: [peran],
      activeRole: peran,
      actorId: "aktor-uji",
    });
    userIdDibuat.push(id);
    return { id, pegawaiId: pid, email };
  }

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaUserAccountRepository(prisma);
    const unit = await prisma.unitKerja.create({
      data: { code: `UJI-USR-${randomUUID().slice(0, 8)}`, name: "Unit Uji Repo Akun" },
    });
    unitId = unit.id;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { entityId: { in: userIdDibuat } } });
    await prisma.user.deleteMany({ where: { id: { in: userIdDibuat } } });
    await prisma.pegawai.deleteMany({ where: { unitKerjaId: unitId } });
    await prisma.unitKerja.deleteMany({ where: { id: unitId } });
    await prisma.$disconnect();
  });

  it("findPegawaiAccountEligibility: null bila pegawai tidak ada, menghitung akun live saja", async () => {
    expect(await repo.findPegawaiAccountEligibility(randomUUID())).toBeNull();

    const pegawaiId = await seedPegawai("AKTIF");
    expect(await repo.findPegawaiAccountEligibility(pegawaiId)).toEqual({
      status: "AKTIF",
      hasLiveAccount: false,
    });

    const { id: userId } = await buatAkun(pegawaiId);
    expect(
      (await repo.findPegawaiAccountEligibility(pegawaiId))?.hasLiveAccount,
    ).toBe(true);

    // Akun yang di-soft-delete bukan akun live.
    await prisma.user.update({ where: { id: userId }, data: { deletedAt: new Date() } });
    expect(
      (await repo.findPegawaiAccountEligibility(pegawaiId))?.hasLiveAccount,
    ).toBe(false);
  });

  it("createUserAccount menulis user, roles, legacyRole, dan audit CREATE dalam satu transaksi", async () => {
    const pegawaiId = await seedPegawai("AKTIF");
    const akhiran = akhiranUnik();
    const userId = await repo.createUserAccount({
      email: `rich-${akhiran}@uji.invalid`,
      name: "Akun Multi Peran",
      passwordHash: `hash-${akhiran}`,
      pegawaiId,
      roles: ["ADMIN", "KEPALA"],
      activeRole: "ADMIN",
      actorId: "aktor-uji",
    });
    userIdDibuat.push(userId);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { roles: true },
    });
    expect(user.isActive).toBe(true);
    expect(user.activeRole).toBe("ADMIN");
    expect(user.pegawaiId).toBe(pegawaiId);
    // legacyRole mengikuti activeRole: non-PEGAWAI → HR_VIEWER.
    expect(user.legacyRole).toBe("HR_VIEWER");
    expect(user.roles.map((r) => r.role).sort()).toEqual(["ADMIN", "KEPALA"]);

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { entity: "user_role", entityId: userId, action: "CREATE" },
    });
    expect(audit.actorId).toBe("aktor-uji");
    expect(audit.after).toMatchObject({
      roles: ["ADMIN", "KEPALA"],
      activeRole: "ADMIN",
      isActive: true,
    });

    // activeRole PEGAWAI memetakan legacyRole EMPLOYEE.
    const akunPegawai = await buatAkun(undefined, "PEGAWAI");
    const userPegawai = await prisma.user.findUniqueOrThrow({
      where: { id: akunPegawai.id },
    });
    expect(userPegawai.legacyRole).toBe("EMPLOYEE");
  });

  it("createUserAccount menolak email duplikat dan tidak menulis user kedua", async () => {
    const { email } = await buatAkun();
    await expect(
      repo.createUserAccount({
        email,
        name: "Duplikat",
        passwordHash: "hash",
        pegawaiId: await seedPegawai("AKTIF"),
        roles: ["PEGAWAI"],
        activeRole: "PEGAWAI",
        actorId: "aktor-uji",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await prisma.user.count({ where: { email } })).toBe(1);
  });

  it("findUserAccount memuat snapshot lengkap dan menolak akun bukan milik pegawai itu", async () => {
    await expect(buatAkun(await seedPegawai("PENSIUN"))).rejects.toMatchObject({ code: "CONFLICT" });
    const { id: userIdPensiun, pegawaiId: pegawaiPensiun } = await buatAkun();
    await prisma.pegawai.update({ where: { id: pegawaiPensiun }, data: { status: "PENSIUN" } });
    expect((await repo.findUserAccount(userIdPensiun))?.pegawaiStatus).toBe("PENSIUN");

    const { id: userId } = await buatAkun();
    await prisma.userRole.create({ data: { userId, role: "KEPALA" } });

    const akun = await repo.findUserAccount(userId);
    expect(akun?.isActive).toBe(true);
    expect(akun?.activeRole).toBe("PEGAWAI");
    expect(akun?.roles.sort()).toEqual(["KEPALA", "PEGAWAI"]);
    expect(akun?.pegawaiStatus).toBe("AKTIF");

    // Pemilik mismatch dan akun soft-deleted tidak boleh terlihat.
    expect(await repo.findUserAccount(userId, await seedPegawai("AKTIF"))).toBeNull();
    await prisma.user.update({ where: { id: userId }, data: { deletedAt: new Date() } });
    expect(await repo.findUserAccount(userId)).toBeNull();
    expect(await repo.findUserAccount(randomUUID())).toBeNull();
  });

  it("setUserActive mengubah isActive dan menulis audit STATUS before/after", async () => {
    const { id: userId } = await buatAkun();
    await repo.setUserActive({ userId, isActive: false, actorId: "aktor-status" });

    expect((await prisma.user.findUniqueOrThrow({ where: { id: userId } })).isActive).toBe(
      false,
    );
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { entity: "user", entityId: userId, action: "STATUS" },
    });
    expect(audit.actorId).toBe("aktor-status");
    expect(audit.before).toMatchObject({ isActive: true });
    expect(audit.after).toMatchObject({ isActive: false });
    expect(audit.catatan).toBe("Akun pegawai dinonaktifkan");
  });

  it("resetUserPassword mengganti hash dan menulis audit UPDATE", async () => {
    const { id: userId } = await buatAkun();
    const hashLama = (await prisma.user.findUniqueOrThrow({ where: { id: userId } }))
      .password;
    await repo.resetUserPassword({
      userId,
      passwordHash: "hash-baru-uji",
      actorId: "aktor-reset",
    });

    expect((await prisma.user.findUniqueOrThrow({ where: { id: userId } })).password).toBe(
      "hash-baru-uji",
    );
    expect(hashLama).not.toBe("hash-baru-uji");
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { entity: "user", entityId: userId, action: "UPDATE", actorId: "aktor-reset" },
    });
    expect(audit.catatan).toBe("Password akun direset");
  });

  it("replaceUserRoles mengganti seluruh role dan activeRole plus audit before/after", async () => {
    const { id: userId } = await buatAkun();
    await repo.replaceUserRoles({
      userId,
      roles: ["ADMIN", "KEPALA"],
      activeRole: "KEPALA",
      actorId: "aktor-role",
    });

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { roles: true },
    });
    expect(user.activeRole).toBe("KEPALA");
    expect(user.roles.map((r) => r.role).sort()).toEqual(["ADMIN", "KEPALA"]);

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { entity: "user_role", entityId: userId, action: "UPDATE", actorId: "aktor-role" },
    });
    expect(audit.before).toMatchObject({ activeRole: "PEGAWAI", roles: ["PEGAWAI"] });
    expect(audit.after).toMatchObject({
      activeRole: "KEPALA",
      roles: ["ADMIN", "KEPALA"],
    });
  });

  it("switchActiveRole hanya mengubah activeRole dan menulis audit", async () => {
    const { id: userId } = await buatAkun();
    await repo.switchActiveRole({ userId, activeRole: "ADMIN", actorId: "aktor-switch" });

    expect((await prisma.user.findUniqueOrThrow({ where: { id: userId } })).activeRole).toBe(
      "ADMIN",
    );
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { entity: "user_role", entityId: userId, actorId: "aktor-switch" },
    });
    expect(audit.catatan).toBe("Switch profil aktif");
    expect(audit.before).toMatchObject({ activeRole: "PEGAWAI" });
    expect(audit.after).toMatchObject({ activeRole: "ADMIN" });
  });

  it("isKepalaSatker hanya true untuk kepala unit yang belum di-soft-delete", async () => {
    const pegawaiId = await seedPegawai("AKTIF");
    expect(await repo.isKepalaSatker(pegawaiId)).toBe(false);
    await prisma.unitKerja.update({
      where: { id: unitId },
      data: { kepalaId: pegawaiId },
    });
    expect(await repo.isKepalaSatker(pegawaiId)).toBe(true);

    await prisma.unitKerja.update({
      where: { id: unitId },
      data: { deletedAt: new Date() },
    });
    expect(await repo.isKepalaSatker(pegawaiId)).toBe(false);
  });
});
